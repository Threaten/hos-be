import { APIError, type CollectionBeforeValidateHook, type CollectionConfig } from 'payload'
import { closedDateFor, restaurantDateKey, type ClosedDate } from '@/collections/Tenants/closedDates'
import { allowAt, allowCreateAt, hideUnless } from '@/access/permissions'
import { sendReservationTelegramNotification } from '@/hooks/sendTelegramNotification'

/**
 * The website can't book a day the branch has marked closed for bookings (Branch settings,
 * Bookings tab). Only bookings sent by the public site are checked: staff signed in to the
 * admin can still add one by hand, e.g. for the private event itself.
 */
const refuseClosedDays: CollectionBeforeValidateHook = async ({ data, operation, req }) => {
  if (operation !== 'create' || req.user || !data?.reservationDateTime || !data.branch) return data
  const branchId = typeof data.branch === 'object' ? (data.branch as { id: string }).id : data.branch
  const branch = (await req.payload
    .findByID({ collection: 'tenants', id: branchId as string, depth: 0, overrideAccess: true, req })
    .catch(() => null)) as { closedDates?: ClosedDate[] | null } | null
  const closed = closedDateFor(branch?.closedDates, restaurantDateKey(data.reservationDateTime as string))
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
    beforeValidate: [refuseClosedDays],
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
  ],
}
