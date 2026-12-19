import type { Field } from "payload";
import { slugify } from "../Articles";

/** A page address made from the Vietnamese name when left empty */
export const slugField = (from = "name"): Field => ({
  name: "slug",
  type: "text",
  label: "Page address",
  unique: true,
  index: true,
  admin: {
    position: "sidebar",
    description: "Lowercase letters, numbers and dashes. Left empty, it is made from the name.",
  },
  hooks: {
    beforeValidate: [({ value, siblingData }) => slugify(String(value || siblingData?.[from] || ""))],
  },
});
