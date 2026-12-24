import { APIError, type CollectionBeforeValidateHook } from 'payload'

import { RESTAURANT_TIME_ZONE } from '@/collections/ClosedDays'
import { toMinutes } from './tables'

/** The website takes no new guests in the last hour; the booking form uses the same limit */
const LAST_BOOKING_BEFORE_CLOSE = 60
const LAST_MINUTE = 23 * 60 + 55

type Hours = { openingHours?: string | null; weekendHours?: string | null }

/** First and last arrival time in minutes, from "15:30–22:00"; null when it can't be read */
function arrivals(text?: string | null): { first: number; last: number } | null {
  const parts = (text ?? '').split(/\s*(?:–|—|-|to)\s*/i)
  const open = toMinutes(parts[0])
  let close = toMinutes(parts[1])
  if (parts.length !== 2 || open === null || close === null) return null
  if (close <= open) close += 1440 // closes after midnight
  const last = Math.min(close - LAST_BOOKING_BEFORE_CLOSE, LAST_MINUTE)
  return last >= open ? { first: open, last } : null
}

/** Is this moment, in Vietnam time, one the branch takes guests at? Unreadable hours refuse nothing. */
export function withinHours(branch: Hours, when: string | Date): boolean {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone: RESTAURANT_TIME_ZONE, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date(when))
      .map((p) => [p.type, p.value]),
  )
  const weekend = parts.weekday === 'Sat' || parts.weekday === 'Sun'
  const hours = (weekend && arrivals(branch.weekendHours)) || arrivals(branch.openingHours)
  const minute = Number(parts.hour) * 60 + Number(parts.minute)
  return !hours || (minute >= hours.first && minute <= hours.last)
}

/** The website can't book a time the branch takes no guests at. Staff signed in to the admin still can. */
export const refuseOutsideHours: CollectionBeforeValidateHook = async ({ data, operation, req }) => {
  if (operation !== 'create' || req.user || !data?.reservationDateTime || !data.branch) return data
  const id = typeof data.branch === 'object' ? (data.branch as { id: string }).id : data.branch
  const branch = await req.payload.findByID({ collection: 'tenants', id: id as string, depth: 0, overrideAccess: true, req })
  if (!withinHours(branch, data.reservationDateTime as string)) {
    throw new APIError('This time is outside our booking hours. Please choose another time.', 400, undefined, true)
  }
  return data
}
