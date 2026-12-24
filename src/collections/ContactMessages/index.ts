import type { CollectionBeforeValidateHook, CollectionConfig } from 'payload'
import { anyone } from '@/access/roles'
import { allowAt, hideUnless } from '@/access/permissions'
import { sendContactTelegramNotification } from '@/hooks/sendTelegramNotification'
import { consentField, recordConsent } from '@/fields/consent'
import { checkGuest, guestFields, refuse, saveGuest } from '@/fields/guest'

/** The message may be left out (please call me back), but it can't be endless */
const checkMessage: CollectionBeforeValidateHook = ({ data, operation, req }) => {
  if (operation !== 'create' || req.user || data?.message == null) return data
  if (typeof data.message !== 'string' || data.message.length > 2000) throw refuse('Your message is too long.')
  return data
}

export const ContactMessages: CollectionConfig = {
  slug: 'contact-messages',
  hooks: {
    beforeValidate: [checkGuest, checkMessage, recordConsent],
    beforeChange: [saveGuest],
    afterChange: [sendContactTelegramNotification],
  },
  access: {
    // Public website submits contact messages
    create: anyone,
    read: allowAt('contactMessages', 'read'),
    update: allowAt('contactMessages', 'update'),
    delete: allowAt('contactMessages', 'delete'),
  },
  admin: {
    useAsTitle: 'customer',
    hidden: hideUnless('contactMessages'),
  },
  fields: [
    {
      name: 'customer',
      type: 'relationship',
      relationTo: 'customers',
    },
    ...guestFields,

    {
      name: 'message',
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
    consentField,
  ],
}
