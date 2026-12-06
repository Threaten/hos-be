import type { Field, GlobalConfig } from "payload";
import { anyone } from "@/access/roles";
import { isSuperAdmin, isSuperAdminAccess } from "@/access/isSuperAdmin";

/**
 * The legal pages every branch site shows, in English and Vietnamese:
 * - the personal data protection policy (/privacy, /vi/chinh-sach-bao-mat), with the form
 *   guests use to ask to see, correct or delete their details;
 * - the terms of use (/terms, /vi/dieu-khoan-su-dung);
 * - the company behind the sites (legal name, tax code, address, contacts), shown on both pages
 *   and in the footer;
 * - the consent line above the booking and contact buttons.
 */
const date = (name: string, label: string): Field => ({
  name,
  label,
  type: "date",
  admin: { date: { pickerAppearance: "dayOnly", displayFormat: "dd MMM yyyy" } },
});

const page = (what: string): Field[] => [
  { name: "title", type: "text", required: true, admin: { description: `The heading of the ${what}, also its name in the footer.` } },
  {
    name: "summary",
    type: "textarea",
    maxLength: 300,
    admin: { rows: 2, description: "One or two sentences under the heading, and the description in Google results." },
  },
  { name: "body", type: "richText", required: true },
  date("updatedOn", "Last updated"),
];

const privacyFields = (lang: "English" | "Vietnamese"): Field[] => [
  ...page("policy"),
  {
    name: "consent",
    label: "Consent line on forms",
    type: "text",
    required: true,
    admin: {
      description: `In ${lang}, shown above the booking and contact buttons and followed by a link to this policy. Sending the form records the guest's consent. E.g. "By sending this form, you agree to our".`,
    },
  },
  {
    name: "requestForm",
    label: "Form for data requests",
    type: "group",
    admin: { description: "At the end of the policy: guests ask to see, correct or delete their details. Answers arrive under Data requests." },
    fields: [
      { name: "title", type: "text", admin: { description: "Leave empty to leave the form out." } },
      { name: "intro", type: "textarea", admin: { rows: 2 } },
      {
        type: "row",
        fields: [
          { name: "nameLabel", type: "text", admin: { width: "33%" } },
          { name: "phoneLabel", type: "text", admin: { width: "33%" } },
          { name: "emailLabel", type: "text", admin: { width: "33%" } },
        ],
      },
      {
        type: "row",
        fields: [
          { name: "typeLabel", label: "Request label", type: "text", admin: { width: "50%" } },
          { name: "detailsLabel", type: "text", admin: { width: "50%" } },
        ],
      },
      {
        name: "types",
        label: "Request names",
        type: "group",
        fields: [
          {
            type: "row",
            fields: [
              { name: "access", type: "text", admin: { width: "33%" } },
              { name: "correct", type: "text", admin: { width: "33%" } },
              { name: "delete", type: "text", admin: { width: "33%" } },
            ],
          },
          {
            type: "row",
            fields: [
              { name: "withdraw", type: "text", admin: { width: "50%" } },
              { name: "other", type: "text", admin: { width: "50%" } },
            ],
          },
        ],
      },
      {
        type: "row",
        fields: [
          { name: "submitLabel", type: "text", admin: { width: "50%" } },
          { name: "successText", type: "text", admin: { width: "50%" } },
        ],
      },
    ],
  },
];

const PrivacyPolicy: GlobalConfig = {
  slug: "privacy-policy",
  label: "Legal pages",
  admin: {
    hidden: ({ user }) => !isSuperAdmin(user as never),
    description: "Privacy policy, terms of use and company details on every branch site, and the consent line on its forms.",
  },
  access: {
    read: anyone,
    update: isSuperAdminAccess,
  },
  fields: [
    {
      type: "tabs",
      tabs: [
        { name: "en", label: "Privacy (English)", description: "Shown at /privacy.", fields: privacyFields("English") },
        { name: "vi", label: "Privacy (Tiếng Việt)", description: "Shown at /vi/chinh-sach-bao-mat.", fields: privacyFields("Vietnamese") },
        { name: "termsEn", label: "Terms (English)", description: "Shown at /terms.", fields: page("terms of use") },
        { name: "termsVi", label: "Terms (Tiếng Việt)", description: "Shown at /vi/dieu-khoan-su-dung.", fields: page("terms of use") },
        {
          name: "company",
          label: "Company",
          description: "The company that runs the restaurants and this website. Shown on the legal pages and in the footer once filled in.",
          fields: [
            { name: "legalName", label: "Company name", type: "text", admin: { description: "As on the business registration certificate." } },
            {
              type: "row",
              fields: [
                { name: "taxCode", label: "Tax code (MST)", type: "text", admin: { width: "50%" } },
                { name: "representative", label: "Legal representative", type: "text", admin: { width: "50%" } },
              ],
            },
            { name: "address", label: "Registered address", type: "text" },
            {
              type: "row",
              fields: [
                { name: "phone", type: "text", admin: { width: "50%" } },
                { name: "email", type: "email", admin: { width: "50%" } },
              ],
            },
          ],
        },
      ],
    },
  ],
};

export default PrivacyPolicy;
