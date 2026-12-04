import { GlobalConfig } from 'payload'
import { anyone } from '@/access/roles'
import { isSuperAdmin, isSuperAdminAccess } from '@/access/isSuperAdmin'

const HomeInformation: GlobalConfig = {
  slug: 'home-information',
  admin: { hidden: ({ user }) => !isSuperAdmin(user as never) },
  access: {
    read: anyone,
    update: isSuperAdminAccess,
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
    },
    {
      name: 'logo',
      type: 'upload',
      relationTo: 'media',
      required: false,
    },
    // {
    //   name: "address(es)",

    //   type: "array",
    //   minRows: 1,
    //   fields: [
    //     {
    //       name: "address",
    //       label: "Address",
    //       type: "text",
    //       required: true,
    //     },
    //   ],
    // },
    {
      name: 'quote(s)',
      type: 'array',
      minRows: 2,
      maxRows: 10,
      fields: [
        {
          name: 'quote',
          label: 'Quote',
          type: 'text',
          required: true,
        },
      ],
    },
    {
      name: 'Catch Phrase 1',
      type: 'text',
      required: true,
    },
    {
      name: 'Catch Phrase Image 1',
      type: 'upload',
      relationTo: 'media',
      required: true,
    },
    {
      name: 'Catch Phrase 2',
      type: 'text',
      required: true,
    },
    {
      name: 'Catch Phrase Image 2',
      type: 'upload',
      relationTo: 'media',
      required: true,
    },
    {
      name: 'Background Image (for Mobile)',
      type: 'upload',
      relationTo: 'media',
      // Optional: the site has its own background when it is empty (e.g. after the picture is deleted)
      admin: { description: 'Optional. A faint picture behind the home page on phones.' },
    }
  ],
}

export default HomeInformation
