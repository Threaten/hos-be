import type { Access, CollectionConfig } from "payload";
import { allowAt, can, hideUnless } from "@/access/permissions";
import type { User } from "@/payload-types";

/**
 * The latest posts of a branch's shop downstairs (The Butter Club), copied from its Threads
 * account every hour by the SEO agent (seo-agent/tools/threads-fetch.mjs, official Threads API,
 * read-only). The shop page shows the newest ones as "Fresh from the oven". Tick "Hide" to keep
 * a post off the site; the agent never unhides it.
 */
const branchId = (value: unknown) =>
  value && typeof value === "object" ? String((value as { id: unknown }).id) : value ? String(value) : null;

const createAccess: Access = ({ req, data }) => {
  const user = req.user as User | null;
  if (!data) return can(user, "branch", "update");
  return can(user, "branch", "update", branchId(data.branch));
};

/** The public site sees posts not hidden; staff see all of their branches' posts */
const readAccess: Access = (args) => (args.req.user ? allowAt("branch", "update")(args) : { hidden: { not_equals: true } });

export const ShopPosts: CollectionConfig = {
  slug: "shop-posts",
  labels: { singular: "Shop post", plural: "Shop posts" },
  defaultSort: "-postedAt",
  access: {
    read: readAccess,
    create: createAccess,
    update: allowAt("branch", "update"),
    delete: allowAt("branch", "update"),
  },
  admin: {
    useAsTitle: "text",
    hidden: hideUnless("branch"),
    defaultColumns: ["text", "postedAt", "hidden", "branch"],
    description:
      "The shop's Threads posts, copied until 15/12/2026. Kept for the record; the shop page no longer shows them (owner: a landing page of the bakes and their photos).",
  },
  fields: [
    { name: "text", type: "textarea", admin: { description: "The post, with the shop's own replies under it." } },
    { name: "images", type: "upload", relationTo: "media", hasMany: true },
    {
      name: "hidden",
      type: "checkbox",
      label: "Hide on the site",
      defaultValue: false,
      admin: { position: "sidebar" },
    },
    {
      name: "postedAt",
      type: "date",
      required: true,
      index: true,
      admin: { position: "sidebar", date: { pickerAppearance: "dayAndTime" } },
    },
    { name: "permalink", type: "text", label: "Link on Threads", admin: { position: "sidebar", readOnly: true } },
    {
      name: "threadsId",
      type: "text",
      unique: true,
      index: true,
      admin: { position: "sidebar", readOnly: true },
    },
    { name: "branch", type: "relationship", relationTo: "tenants", required: true, index: true, admin: { position: "sidebar" } },
  ],
};
