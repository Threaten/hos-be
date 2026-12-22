/**
 * Which times still have a free table.
 *
 * A branch has a number of tables and each party keeps theirs for a set time (120 minutes at Red Bistro).
 * A guest can arrive at a time only if a table stays free from then until they leave.
 * This file only calculates; reading the bookings is in availability.ts.
 */

export type Party = { start: number; guests: number }
/** `tables` is all of them; `large` of those seat `largeSeats`, the others `seats` */
export type TableRules = { tables: number; turn: number; seats: number; large?: number; largeSeats?: number }
/** Minutes of the day, both ends included */
export type MinuteRange = [number, number]

const STEP = 5
const DAY = 24 * 60

/** "18:00", "18h30", "18" → minutes since midnight */
export function toMinutes(value?: string | null): number | null {
  const m = (value ?? '').trim().match(/^(\d{1,2})(?:[:.h](\d{2})?)?$/i)
  if (!m) return null
  const h = Number(m[1])
  const min = Number(m[2] ?? 0)
  return h > 24 || min > 59 || h * 60 + min > DAY ? null : h * 60 + min
}

/**
 * The tables a party takes: as few as possible, and large ones only when it doesn't fit without.
 * With tables of 5 and 6: 5 guests take any table, 6 a large one, 7 any two.
 */
export function tablesFor(guests: number, { tables, seats, large = 0, largeSeats = 0 }: TableRules): { all: number; large: number } {
  const extra = large > 0 ? Math.max(0, largeSeats - seats) : 0
  for (let all = 1; all < tables; all++) {
    const short = guests - all * seats
    const needed = short <= 0 ? 0 : extra ? Math.ceil(short / extra) : Infinity
    if (needed <= Math.min(all, large)) return { all, large: needed }
  }
  return { all: Math.max(tables, Math.ceil(guests / seats)), large: 0 }
}

/** Can a party of `guests` arrive at `start` and keep a table for the whole turn? */
export function fits(parties: Party[], start: number, guests: number, rules: TableRules): boolean {
  const { tables, turn, large = 0 } = rules
  const need = tablesFor(guests, rules)
  const seated = parties.map((p) => ({ start: p.start, ...tablesFor(p.guests, rules) }))
  // The number of taken tables only goes up when a party arrives, so those moments are enough
  const moments = [start, ...parties.map((p) => p.start).filter((s) => s > start && s < start + turn)]
  return moments.every((t) => {
    const now = seated.filter((p) => p.start <= t && t < p.start + turn)
    const taken = (kind: 'all' | 'large') => now.reduce((n, p) => n + p[kind], 0)
    // Large tables only matter to a party that needs one: a small party can be seated at any table left
    return taken('all') + need.all <= tables && (need.large === 0 || taken('large') + need.large <= large)
  })
}

/** The arrival times of a day that `isFull` refuses, joined into ranges */
export function fullRanges(isFull: (minute: number) => boolean): MinuteRange[] {
  const out: MinuteRange[] = []
  for (let m = 0; m < DAY; m += STEP) {
    if (!isFull(m)) continue
    const last = out[out.length - 1]
    if (last && last[1] === m - STEP) last[1] = m
    else out.push([m, m])
  }
  return out
}

// ─── The team's booking sheet ────────────────────────────────────────────────

export type SheetBooking = { day: string; start: number; guests: number; name: string; cancelled: boolean }
export type WebBooking = { id: string; day: string; start: number; guests: number; name: string }

function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c !== '"') cell += c
      else if (text[i + 1] === '"') {
        cell += '"'
        i++
      } else quoted = false
    } else if (c === '"') quoted = true
    else if (c === ',') {
      row.push(cell)
      cell = ''
    } else if (c === '\n') {
      row.push(cell.replace(/\r$/, ''))
      rows.push(row)
      row = []
      cell = ''
    } else cell += c
  }
  if (cell || row.length) rows.push([...row, cell])
  return rows
}

/** Written with its accent: "Huy" without one is a guest's name */
const CANCELLED = /h(?:ủy|uỷ)|cancel/i

/**
 * Columns of the sheet: A day (dd/mm/yyyy), B time, C name, D guests, E table wish, F deposit, G note, H outlet.
 * Rows without a readable day or time are left out.
 */
export function readSheet(csv: string, outlet: string): SheetBooking[] {
  const wanted = outlet.trim().toLowerCase()
  const out: SheetBooking[] = []
  for (const r of parseCsv(csv)) {
    if ((r[7] ?? '').trim().toLowerCase() !== wanted) continue
    const d = (r[0] ?? '').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
    const start = toMinutes((r[1] ?? '').trim().replace(/^(\d{1,2}:\d{2}):\d{2}$/, '$1'))
    if (!d || start === null) continue
    out.push({
      day: `${d[3]}-${d[2]!.padStart(2, '0')}-${d[1]!.padStart(2, '0')}`,
      start,
      // "4-5" counts as 5
      guests: Math.max(0, ...((r[3] ?? '').match(/\d+/g) ?? []).map(Number)) || 2,
      name: r[2] ?? '',
      cancelled: CANCELLED.test([r[2], r[4], r[5], r[6]].join(' ').normalize('NFC')),
    })
  }
  return out
}

const TITLES = new Set(['a', 'c', 'e', 'anh', 'chi', 'em', 'ms', 'mr', 'mrs', 'miss', 'co', 'chu'])
const nameWords = (name: string) => {
  const words = name
    .replace(/\(.*?\)/g, ' ')
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z]+/)
    .filter(Boolean)
  const kept = words.filter((w) => !TITLES.has(w))
  return new Set(kept.length ? kept : words)
}

/** "Lan" and "Nguyễn Thị Lan" are the same guest; "Lan" and "Mai" are not */
function sameName(a: string, b: string): boolean {
  const [small, big] = [nameWords(a), nameWords(b)].sort((x, y) => x.size - y.size)
  return small!.size > 0 && [...small!].every((w) => big!.has(w))
}

/** Staff may move the time a little after calling the guest */
const COPY_WITHIN = 120

/**
 * Which row of the sheet each website booking was copied to: same day and name, about the same time.
 * Each row belongs to one booking at most, the nearest in time; rows still standing go before cancelled ones.
 */
export function findCopies(web: WebBooking[], sheet: SheetBooking[]): Map<WebBooking, SheetBooking> {
  const left = new Set(web)
  const copies = new Map<WebBooking, SheetBooking>()
  for (const row of [...sheet].sort((a, b) => Number(a.cancelled) - Number(b.cancelled))) {
    let best: WebBooking | null = null
    for (const w of left) {
      const apart = Math.abs(w.start - row.start)
      if (w.day !== row.day || apart > COPY_WITHIN || !sameName(w.name, row.name)) continue
      if (!best || apart < Math.abs(best.start - row.start)) best = w
    }
    if (!best) continue
    left.delete(best)
    copies.set(best, row)
  }
  return copies
}

/**
 * Bookings from the website and the sheet together. The sheet has the last word: a website booking copied there
 * is counted once, as the sheet has it (also when the sheet says it is cancelled). When unsure both count: better
 * a table too many held than one promised twice.
 */
export function mergeBookings(web: WebBooking[], sheet: SheetBooking[]): (Party & { day: string })[] {
  const copies = findCopies(web, sheet)
  return [...sheet.filter((r) => !r.cancelled), ...web.filter((w) => !copies.has(w))].map(({ day, start, guests }) => ({ day, start, guests }))
}
