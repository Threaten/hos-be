import type { CollectionAfterChangeHook, CollectionBeforeValidateHook, CollectionConfig } from "payload";
import { anyone } from "@/access/roles";
import { allowAt, hideUnless } from "@/access/permissions";
import { cleanName, openBranch, refuse } from "@/fields/guest";
import { sendZaloMessage } from "@/utilities/zalo";

/**
 * Requests from guests about their own personal data, sent from the form on the privacy
 * policy page: see what we hold, correct it, delete it, withdraw consent or stop offers.
 * Whoever handles customers answers them; the team gets a notice as each one arrives.
 */
export const REQUEST_TYPES = [
  { label: "See my details", value: "access" },
  { label: "Correct my details", value: "correct" },
  { label: "Delete my details", value: "delete" },
  { label: "Withdraw my consent", value: "withdraw" },
  { label: "Something else", value: "other" },
] as const;

/**
 * The website may only send the guest's own fields; the status starts at New. Any country's phone number is
 * accepted: the law gives everyone this right, not only guests with a Vietnamese number.
 */
const publicDefaults: CollectionBeforeValidateHook = async ({ data, operation, req }) => {
  if (operation !== "create" || req.user || !data) return data;
  const name = cleanName(data.name);
  if (!name) throw refuse("Please give your name.");
  const digits = typeof data.phone === "string" && /^[\d\s+().-]+$/.test(data.phone) ? data.phone.replace(/\D/g, "") : "";
  if (digits.length < 8 || digits.length > 15) throw refuse("Please give a valid phone number.");
  if (data.branch) await openBranch(req, data.branch);
  data.name = name;
  data.status = "new";
  data.handlingNote = undefined;
  return data;
};

const notifyTeam: CollectionAfterChangeHook = async ({ doc, operation, req }) => {
  if (operation !== "create") return doc;
  const type = REQUEST_TYPES.find((t) => t.value === doc.requestType)?.label ?? doc.requestType;
  const message = [
    "[Personal data request]",
    type,
    doc.name,
    doc.phone,
    doc.email || "",
    doc.details ? `"${String(doc.details).slice(0, 300)}"` : "",
    "Answer it in the admin: Data requests.",
  ]
    .filter(Boolean)
    .join("\n");
  await Promise.allSettled([sendZaloMessage(message)]).then((results) =>
    results.forEach((r) => r.status === "rejected" && req.payload.logger.error({ err: r.reason }, "Data request notice failed")),
  );
  return doc;
};

export const DataRequests: CollectionConfig = {
  slug: "data-requests",
  labels: { singular: "Data request", plural: "Data requests" },
  defaultSort: "-createdAt",
  access: {
    // Guests send requests from the privacy policy page
    create: anyone,
    read: allowAt("customers", "update"),
    update: allowAt("customers", "update"),
    delete: allowAt("customers", "delete"),
  },
  hooks: { beforeValidate: [publicDefaults], afterChange: [notifyTeam] },
  admin: {
    useAsTitle: "name",
    hidden: hideUnless("customers"),
    defaultColumns: ["name", "phone", "requestType", "status", "createdAt"],
    description:
      "Guests asking to see, correct or delete their personal data, or to withdraw consent. Answer each one promptly and note what was done.",
  },
  fields: [
    { name: "name", type: "text", required: true, maxLength: 120 },
    { name: "phone", type: "text", required: true, maxLength: 40 },
    { name: "email", type: "email" },
    {
      name: "requestType",
      label: "Request",
      type: "select",
      required: true,
      options: REQUEST_TYPES.map((t) => ({ ...t })),
    },
    { name: "details", type: "textarea", maxLength: 2000 },
    {
      name: "branch",
      type: "relationship",
      relationTo: "tenants",
      admin: { description: "The branch site the request was sent from." },
    },
    {
      name: "status",
      type: "select",
      required: true,
      defaultValue: "new",
      options: [
        { label: "New", value: "new" },
        { label: "In progress", value: "in-progress" },
        { label: "Done", value: "done" },
      ],
      admin: { position: "sidebar" },
    },
    {
      name: "handlingNote",
      label: "What was done",
      type: "textarea",
      admin: { position: "sidebar", description: "For the team: what you changed or deleted, and when you told the guest." },
    },
  ],
};
