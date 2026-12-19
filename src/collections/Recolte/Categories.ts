import type { CollectionConfig } from "payload";
import { RECOLTE_GROUP, hideRecolte, recolteCan } from "./access";
import { slugField } from "./slug";
import { withEn } from "./en";

/** The shelves of the shop: Mứt, Xốt, Siro, Hộp quà… in the order they show on the site */
export const RecolteCategories: CollectionConfig = {
  slug: "recolte-categories",
  labels: { singular: "Category", plural: "Categories" },
  defaultSort: "order",
  access: {
    read: () => true,
    create: recolteCan("update"),
    update: recolteCan("update"),
    delete: recolteCan("delete"),
  },
  admin: {
    group: RECOLTE_GROUP,
    useAsTitle: "name",
    defaultColumns: ["name", "nameEn", "nameFr", "order"],
    hidden: hideRecolte,
    description: "The shop's shelves (Mứt, Xốt, Siro, Hộp quà…). The site lists them by Order.",
  },
  fields: [
    {
      type: "row",
      fields: [
        { name: "name", type: "text", label: "Name (Vietnamese)", required: true, admin: { width: "34%", placeholder: "Mứt" } },
        { name: "nameEn", type: "text", label: "Name (English)", admin: { width: "33%", placeholder: "Jams" } },
        { name: "nameFr", type: "text", label: "Small French name beside it", admin: { width: "33%", placeholder: "Confitures" } },
      ],
    },
    withEn({ name: "intro", type: "textarea", label: "One line about it", admin: { rows: 2 } }),
    { name: "order", type: "number", defaultValue: 10, admin: { position: "sidebar", description: "Smaller comes first." } },
    slugField(),
  ],
};
