import type { Access, CollectionConfig } from 'payload'
import { allowAnywhere } from '@/access/permissions'

/** Names and phone numbers: never for the public. The website's forms go through fields/guest.ts. */
const staff: Access = ({ req }) => Boolean(req.user)

export const Customers: CollectionConfig = {
  slug: 'customers',
  access: {
    create: staff,
    read: staff,
    update: allowAnywhere('customers', 'update'),
    delete: allowAnywhere('customers', 'delete'),
  },
  admin: {
    useAsTitle: 'customerName',
  },
  fields: [
    {
      name: 'customerName',
      type: 'text',
    },
    {
      name: 'customerPhone',
      type: 'text',
      unique: true,
    },
    {
      name: 'reservationHistory',
      type: 'join',
      collection: 'reservations',
      on: 'customer',
    },
    {
      name: 'contactHistory',
      type: 'join',
      collection: 'contact-messages',
      on: 'customer',
    },
  ],
}
