import { randomInt } from 'node:crypto'
import type { CollectionBeforeChangeHook, Endpoint } from 'payload'

import type { Customer, Media, Tenant } from '@/payload-types'

/**
 * The confirmation letter a guest sees right after booking on the website
 * (fe: /reservation/<booking no.> on the branch's site).
 *
 * Every booking gets a booking number such as RB-7KQ4-M9XD: the branch's initials and
 * eight random characters. The number is the only key to the letter, so it is long
 * enough that nobody can guess another guest's.
 */
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ' // no 0/O, 1/I/L

const initials = (name?: string | null) =>
  (name ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0]!.toUpperCase())
    .join('')
    .replace(/[^A-Z]/g, '')
    .slice(0, 3) || 'HS'

const randomPart = (n: number) => Array.from({ length: n }, () => ALPHABET[randomInt(ALPHABET.length)]).join('')

export const setLetterCode: CollectionBeforeChangeHook = async ({ data, operation, req }) => {
  // Always chosen here, never taken from what the form sent
  if (operation !== 'create') return data
  const branchId = typeof data.branch === 'object' && data.branch ? (data.branch as { id: string }).id : data.branch
  let name: string | null = null
  if (branchId) {
    const branch = await req.payload
      .findByID({ collection: 'tenants', id: branchId as string, depth: 0, overrideAccess: true, req })
      .catch(() => null)
    name = branch?.name ?? null
  }
  data.letterCode = `${initials(name)}-${randomPart(4)}-${randomPart(4)}`
  return data
}

/** How long after the booking date the letter can still be opened */
const KEEP_DAYS = 30

/** "0901234567" → "090 ••• 4567": enough for the guest to recognise their number */
const maskPhone = (phone?: string | null) => {
  const digits = (phone ?? '').replace(/\D/g, '')
  return digits.length >= 7 ? `${digits.slice(0, 3)} ••• ${digits.slice(-4)}` : null
}

/**
 * GET /api/reservations/letter/:code
 * What the letter shows, and nothing else: no ids, no full phone number, no other bookings.
 */
export const letterEndpoint: Endpoint = {
  path: '/letter/:code',
  method: 'get',
  handler: async (req) => {
    const code = String(req.routeParams?.code ?? '').toUpperCase()
    const notFound = () => Response.json({ error: 'Not found' }, { status: 404, headers: { 'Cache-Control': 'no-store' } })
    if (!/^[A-Z]{1,3}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code)) return notFound()

    const { docs } = await req.payload.find({
      collection: 'reservations',
      where: { letterCode: { equals: code } },
      depth: 2,
      limit: 1,
      overrideAccess: true, // the booking number is the key; only the fields below leave
      req,
    })
    const booking = docs[0]
    if (!booking || booking.status === 'Cancelled') return notFound()
    const when = new Date(booking.reservationDateTime)
    if (Date.now() - when.getTime() > KEEP_DAYS * 86_400_000) return notFound()

    const branch = typeof booking.branch === 'object' ? (booking.branch as Tenant) : null
    const customer = typeof booking.customer === 'object' ? (booking.customer as Customer | null) : null
    const logo = branch?.logo && typeof branch.logo === 'object' ? (branch.logo as Media) : null

    return Response.json(
      {
        code,
        // The name typed for this booking: a phone number alone must not bring up someone's name
        name: booking.guestName || customer?.customerName || null,
        phone: maskPhone(customer?.customerPhone),
        reservationDateTime: booking.reservationDateTime,
        numberOfGuests: booking.numberOfGuests,
        specialRequests: booking.specialRequests ?? null,
        branch: branch
          ? {
              name: branch.name,
              domain: branch.domain,
              address: branch.address ?? null,
              phone: branch.phone ?? null,
              mainColor: branch.mainColor ?? null,
              logo: logo?.url ?? null,
            }
          : null,
      },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  },
}
