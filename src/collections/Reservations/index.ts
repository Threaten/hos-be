import { APIError, type CollectionBeforeValidateHook, type CollectionConfig } from 'payload'
import { closedDateFor, restaurantDateKey } from '@/collections/ClosedDays'
import { allowAt, allowCreateAt, hideUnless } from '@/access/permissions'
import { sendReservationTelegramNotification } from '@/hooks/sendTelegramNotification'
import { consentField, recordConsent } from '@/fields/consent'
import { checkGuest, guestFields, saveGuest } from '@/fields/guest'
import { availabilityEndpoint, refuseFullTimes } from './availability'
import { checkBooking } from './check'
import { refuseOutsideHours } from './hours'
import { letterEndpoint, setLetterCode } from './letter'

/**
 * The website can't book a day the branch has marked closed for bookings (Days without
 * bookings, under Reservations). Only bookings sent by the public site are checked: staff signed in to the
 * admin can still add one by hand, e.g. for the private event itself.
 */
const refuseClosedDays: CollectionBeforeValidateHook = async ({ data, operation, req }) => {
  if (operation !== 'create' || req.user || !data?.reservationDateTime || !data.branch) return data
  const branchId = typeof data.branch === 'object' ? (data.branch as { id: string }).id : data.branch
  const { docs } = await req.payload.find({
    collection: 'closed-days',
    where: { branch: { equals: branchId } },
    pagination: false,
    depth: 0,
    overrideAccess: true,
    req,
  })
  const closed = closedDateFor(docs, restaurantDateKey(data.reservationDateTime as string))
  if (closed) {
    const why = closed.reason?.trim()
    throw new APIError(
      `We are not taking bookings on this day${why ? ` (${why})` : ''}. Please choose another day.`,
      400,
      undefined,
      true,
    )
  }
  return data
}

export const Reservations: CollectionConfig = {
  slug: 'reservations',
  hooks: {
    beforeValidate: [checkGuest, checkBooking, refuseClosedDays, refuseOutsideHours, recordConsent],
    beforeChange: [setLetterCode, refuseFullTimes, saveGuest],
    afterChange: [sendReservationTelegramNotification],
  },
  access: {
    // Public website submits reservations
    // (signed-in people need the permission at that branch)
    create: (args) => !args.req.user || allowCreateAt('reservations')(args),
    read: allowAt('reservations', 'read'),
    update: allowAt('reservations', 'update'),
    delete: allowAt('reservations', 'delete'),
  },
  endpoints: [availabilityEndpoint, letterEndpoint],
  admin: {
    useAsTitle: 'customer',
    hidden: hideUnless('reservations'),
    defaultColumns: [
      'customer',
      'reservationDateTime',
      'branch',
      'numberOfGuests',
      'specialRequests',
      'status',
    ],
    components: {
      beforeList: ['@/collections/Reservations/components/CalendarView'],
    },
  },
  fields: [
    {
      name: 'customer',
      type: 'relationship',
      relationTo: 'customers',
    },
    ...guestFields,

    {
      name: 'reservationDateTime',
      type: 'date',
      required: true,
      admin: {
        date: {
          pickerAppearance: 'dayAndTime',
          displayFormat: 'dd MM yyyy hh:mm a',
        },
      },
    },

    {
      name: 'numberOfGuests',
      type: 'number',
      required: true,
      min: 1,
    },
    {
      name: 'specialRequests',
      type: 'textarea',
      required: false,
    },
    {
      name: 'branch',
      type: 'relationship',
      relationTo: 'tenants',
      required: true,
    },
    {
      name: 'status',
      type: 'select',
      options: ['Pending', 'Confirmed', 'Cancelled'],
      defaultValue: 'Pending',
      required: true,
    },
    {
      name: 'letterCode',
      label: 'Booking no.',
      type: 'text',
      index: true,
      access: { update: () => false },
      admin: {
        position: 'sidebar',
        readOnly: true,
        description: 'Given when the booking is made. The guest sees it on the confirmation letter the website shows after booking.',
      },
    },
    consentField,
  ],
}
