import type { CollectionBeforeValidateHook } from 'payload'

import { findCustomer, openBranch, refuse } from '@/fields/guest'

/** As many as the booking form offers; larger groups write or call */
const MAX_GUESTS = 8
const MAX_NOTE = 1000
const MAX_AHEAD_MS = 366 * 86_400_000

/**
 * Everything the booking form checks, checked again here: the form can be out of date, or skipped altogether.
 * Staff signed in to the admin may still add any booking.
 */
export const checkBooking: CollectionBeforeValidateHook = async ({ data, operation, req }) => {
  if (operation !== 'create' || req.user || !data) return data

  const when = typeof data.reservationDateTime === 'string' ? new Date(data.reservationDateTime) : new Date(NaN)
  if (Number.isNaN(when.getTime())) throw refuse('Please choose a day and a time.')
  if (when.getTime() <= Date.now()) throw refuse('This time has passed. Please choose a later time.')
  if (when.getTime() > Date.now() + MAX_AHEAD_MS) throw refuse('This day is too far ahead. Please choose an earlier day.')

  const guests = data.numberOfGuests
  if (!Number.isInteger(guests) || guests < 1 || guests > MAX_GUESTS) throw refuse(`Please choose 1 to ${MAX_GUESTS} guests.`)

  const note = data.specialRequests
  if (note != null && (typeof note !== 'string' || note.length > MAX_NOTE)) throw refuse('Your note is too long.')

  const branch = await openBranch(req, data.branch)
  if (branch.status === 'closed' || branch.status === 'temporarily-closed') throw refuse('This branch is not taking bookings now.')

  // Sent twice: a double tap, or a lost connection after the first one arrived
  const customer = data.guestPhone ? await findCustomer(req, data.guestPhone) : null
  if (customer) {
    const { totalDocs } = await req.payload.count({
      collection: 'reservations',
      where: {
        and: [
          { customer: { equals: customer.id } },
          { branch: { equals: branch.id } },
          { reservationDateTime: { equals: when.toISOString() } },
          { status: { not_equals: 'Cancelled' } },
        ],
      },
      overrideAccess: true,
      req,
    })
    if (totalDocs) throw refuse('You already have a booking at this time.')
  }
  return { ...data, reservationDateTime: when.toISOString() }
}
