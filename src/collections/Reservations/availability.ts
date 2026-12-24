import { APIError, type CollectionBeforeChangeHook, type Endpoint, type Payload, type PayloadRequest } from 'payload'

import { RESTAURANT_TIME_ZONE, restaurantDateKey } from '@/collections/ClosedDays'
import type { Customer, Reservation, Tenant } from '@/payload-types'
import { findCopies, fits, fullRanges, mergeBookings, readSheet, toMinutes, type MinuteRange, type SheetBooking, type WebBooking } from './tables'

const DAY_MS = 864e5
const midnight = (day: string) => new Date(`${day}T00:00:00+07:00`)
const addDays = (day: string, n: number) => restaurantDateKey(new Date(midnight(day).getTime() + n * DAY_MS))

const minuteOf = (value: string) => {
  const [h, m] = new Intl.DateTimeFormat('en-GB', { timeZone: RESTAURANT_TIME_ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .format(new Date(value))
    .split(':')
    .map(Number)
  return h! * 60 + m!
}

// ─── The booking sheet, read again every few seconds while someone books ─────

/** The CSV address of a Google Sheet tab; null for any other link */
export function sheetCsvUrl(link?: string | null): string | null {
  const m = (link ?? '').trim().match(/^https:\/\/docs\.google\.com\/spreadsheets\/d\/([\w-]{20,})/)
  if (!m) return null
  return `https://docs.google.com/spreadsheets/d/${m[1]}/export?format=csv&gid=${link!.match(/[#?&]gid=(\d+)/)?.[1] ?? '0'}`
}

const FRESH_MS = 5_000
/** Nobody looked at the form for a while: too old to show even for a moment */
const OLD_MS = 60_000
/** After a failed read, so Google is not asked again and again when it refuses */
const RETRY_MS = 30_000
type Copy = { rows: SheetBooking[]; next: number; readAt: number; loading?: Promise<void> }
// Kept in memory only: guests' names never go to the database from here
const copies = new Map<string, Copy>()

/** `wait`: read an old copy again first (when a booking is sent); otherwise answer at once and refresh behind it */
async function sheetBookings(payload: Payload, wait: boolean, link?: string | null, outlet?: string | null): Promise<SheetBooking[]> {
  const url = sheetCsvUrl(link)
  if (!url || !outlet?.trim()) return []
  const key = `${url} ${outlet}`
  const copy = copies.get(key) ?? { rows: [], next: 0, readAt: 0 }
  copies.set(key, copy)
  if (Date.now() >= copy.next) {
    copy.loading ??= (async () => {
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(8000), cache: 'no-store' })
        if (!res.ok || !res.headers.get('content-type')?.includes('text/csv')) throw new Error(`the sheet answered ${res.status}`)
        copy.rows = readSheet(await res.text(), outlet)
        copy.next = Date.now() + FRESH_MS
        copy.readAt = Date.now()
      } catch (err) {
        // The last copy that could be read stays in use
        copy.next = Date.now() + RETRY_MS
        payload.logger.error({ err }, 'Booking sheet not read')
      } finally {
        copy.loading = undefined
      }
    })()
    if (wait || Date.now() - copy.readAt > OLD_MS) await copy.loading
  }
  return copy.rows
}

const asWebBooking = (d: Reservation): WebBooking => ({
  id: d.id,
  day: restaurantDateKey(d.reservationDateTime),
  start: minuteOf(d.reservationDateTime),
  guests: d.numberOfGuests,
  name: d.guestName || (d.customer as Customer | null)?.customerName || '',
})

// ─── Full times ──────────────────────────────────────────────────────────────

/**
 * Tables just given to a website booking that is still being saved, so two guests sending at the same moment
 * can't both get the last one. It carries the booking number as id, so it is skipped as soon as the booking itself
 * can be read, and it is forgotten after a few seconds in case saving fails.
 */
type Hold = WebBooking & { branch: string; until: number }
let holds: Hold[] = []
const HOLD_MS = 20_000

type Check = (day: string, minute: number, guests: number) => boolean

/** Reads a branch's bookings for a run of days; the returned check says whether an arrival time is full */
async function loadFull(req: PayloadRequest, branchId: string, from: string, days: number, wait: boolean): Promise<Check> {
  const branch = (await req.payload.findByID({ collection: 'tenants', id: branchId, depth: 0, overrideAccess: true, req })) as Tenant
  const until = addDays(from, days)

  const locks = await req.payload.find({
    collection: 'closed-days',
    where: { branch: { equals: branchId } },
    pagination: false,
    depth: 0,
    overrideAccess: true,
    req,
  })
  // Without hours a record closes the whole day: Days without bookings handles those
  const hours = locks.docs
    .filter((row) => row.startTime || row.endTime)
    .map((row) => ({
      first: restaurantDateKey(row.from),
      last: restaurantDateKey(row.to || row.from),
      start: toMinutes(row.startTime) ?? 0,
      end: toMinutes(row.endTime) ?? 1440,
    }))
  const locked = (day: string, minute: number) =>
    hours.some((h) => day >= h.first && day <= h.last && minute >= h.start && minute < h.end)

  const setup = branch.tableBooking
  if (!setup?.tables) return locked
  const rules = {
    tables: setup.tables,
    turn: setup.turnMinutes || 120,
    seats: setup.seatsPerTable || 4,
    large: Math.min(setup.largeTables || 0, setup.tables),
    largeSeats: setup.seatsPerLargeTable || 0,
  }

  const sheet = await sheetBookings(req.payload, wait, setup.sheetUrl, setup.sheetOutlet)
  const { docs } = await req.payload.find({
    collection: 'reservations',
    where: {
      and: [
        { branch: { equals: branchId } },
        { status: { not_equals: 'Cancelled' } },
        { reservationDateTime: { greater_than_equal: midnight(from).toISOString() } },
        { reservationDateTime: { less_than: midnight(until).toISOString() } },
      ],
    },
    pagination: false,
    depth: 1,
    overrideAccess: true,
    req,
  })
  // From here to the end nothing waits, so a hold placed right after the check is seen by the next one
  const saved = new Set(docs.map((d) => d.letterCode))
  holds = holds.filter((h) => h.until > Date.now())
  const web: WebBooking[] = [
    ...docs.map(asWebBooking),
    ...holds.filter((h) => h.branch === branchId && !saved.has(h.id)),
  ]
  const byDay = new Map<string, { start: number; guests: number }[]>()
  for (const b of mergeBookings(web, sheet.filter((r) => r.day >= from && r.day < until))) {
    byDay.set(b.day, [...(byDay.get(b.day) ?? []), b])
  }
  return (day, minute, guests) => locked(day, minute) || !fits(byDay.get(day) ?? [], minute, guests, rules)
}

/**
 * GET /api/reservations/availability?branch=<id>&guests=2&from=2026-12-24&days=92
 * → { days: { "2026-12-24": [[1080, 1170]] } }: arrival times that are full, in minutes of the day.
 * Only that: no guests, no counts. Days with nothing full are left out.
 */
export const availabilityEndpoint: Endpoint = {
  path: '/availability',
  method: 'get',
  handler: async (req) => {
    const q = new URL(req.url ?? '', 'http://localhost').searchParams
    const branch = q.get('branch') ?? ''
    const today = restaurantDateKey(new Date())
    const asked = q.get('from') ?? today
    const from = /^\d{4}-\d{2}-\d{2}$/.test(asked) && !Number.isNaN(midnight(asked).getTime()) && asked > today ? asked : today
    const days = Math.min(Math.max(Math.trunc(Number(q.get('days'))) || 1, 1), 100)
    const guests = Math.min(Math.max(Math.trunc(Number(q.get('guests'))) || 2, 1), 50)
    const headers = { 'Cache-Control': 'no-store' }
    if (!/^[a-f0-9]{24}$/i.test(branch)) return Response.json({ error: 'Unknown branch' }, { status: 400, headers })
    try {
      const isFull = await loadFull(req, branch, from, days, false)
      const out: Record<string, MinuteRange[]> = {}
      for (let i = 0; i < days; i++) {
        const day = addDays(from, i)
        const ranges = fullRanges((minute) => isFull(day, minute, guests))
        if (ranges.length) out[day] = ranges
      }
      return Response.json({ days: out }, { headers })
    } catch {
      return Response.json({ error: 'Not available' }, { status: 404, headers })
    }
  },
}

/**
 * The website can't book a time with no free table, or one staff locked. Staff signed in to the admin still can:
 * they know when two tables can be pushed together or a guest leaves early. Runs after setLetterCode.
 */
export const refuseFullTimes: CollectionBeforeChangeHook = async ({ data, operation, req }) => {
  if (operation !== 'create' || req.user || !data?.reservationDateTime || !data.branch) return data
  const branch = String(typeof data.branch === 'object' ? (data.branch as { id: string }).id : data.branch)
  const day = restaurantDateKey(data.reservationDateTime as string)
  const start = minuteOf(data.reservationDateTime as string)
  const guests = Number(data.numberOfGuests) || 1
  const isFull = await loadFull(req, branch, day, 1, true)
  if (isFull(day, start, guests)) {
    throw new APIError('This time is fully booked. Please choose another time.', 400, undefined, true)
  }
  holds.push({ id: data.letterCode, name: '', branch, day, start, guests, until: Date.now() + HOLD_MS })
  return data
}

// ─── The sheet has the last word ─────────────────────────────────────────────

/**
 * Staff check a website booking and then copy it into the sheet, so a pending booking found there becomes
 * Confirmed. Nothing else changes: cancelled bookings stay cancelled, and one not in the sheet stays pending.
 */
export async function confirmFromSheet(payload: Payload): Promise<number> {
  let confirmed = 0
  const { docs: branches } = await payload.find({ collection: 'tenants', pagination: false, depth: 0, overrideAccess: true })
  for (const branch of branches) {
    const setup = branch.tableBooking
    if (!setup?.sheetUrl) continue
    const today = restaurantDateKey(new Date())
    const { docs } = await payload.find({
      collection: 'reservations',
      where: {
        and: [
          { branch: { equals: branch.id } },
          { status: { not_equals: 'Cancelled' } },
          { reservationDateTime: { greater_than_equal: midnight(today).toISOString() } },
        ],
      },
      pagination: false,
      depth: 1,
      overrideAccess: true,
    })
    const pending = new Set(docs.filter((d) => d.status === 'Pending').map((d) => d.id))
    if (!pending.size) continue
    const sheet = await sheetBookings(payload, true, setup.sheetUrl, setup.sheetOutlet)
    for (const [booking, row] of findCopies(docs.map(asWebBooking), sheet.filter((r) => r.day >= today))) {
      if (row.cancelled || !pending.has(booking.id)) continue
      // Only if still pending: staff may have just changed it by hand
      const done = await payload.update({
        collection: 'reservations',
        where: { and: [{ id: { equals: booking.id } }, { status: { equals: 'Pending' } }] },
        data: { status: 'Confirmed' },
        depth: 0,
        overrideAccess: true,
      })
      confirmed += done.docs.length
      for (const e of done.errors) payload.logger.error(`Booking ${booking.id} not confirmed: ${e.message}`)
    }
  }
  return confirmed
}

const CONFIRM_EVERY_MS = 60_000
const timers = globalThis as { confirmFromSheetTimer?: NodeJS.Timeout }

/** Looks at the sheet every minute on the live server, also when nobody has the booking form open */
export function startConfirmingFromSheet(payload: Payload): void {
  if (process.env.NODE_ENV !== 'production' || process.env.NEXT_PHASE === 'phase-production-build') return
  if (timers.confirmFromSheetTimer) return
  let busy = false
  timers.confirmFromSheetTimer = setInterval(() => {
    if (busy) return
    busy = true
    confirmFromSheet(payload)
      .catch((err) => payload.logger.error({ err }, 'Could not confirm bookings from the sheet'))
      .finally(() => {
        busy = false
      })
  }, CONFIRM_EVERY_MS)
  timers.confirmFromSheetTimer.unref()
}
