import type { CollectionConfig } from "payload";
import { richText } from "../../fields/richTextField";
import { RECOLTE_GROUP, hideRecolte, publishedOrStaff, recolteCan } from "./access";
import { slugField } from "./slug";
import { withEn } from "./en";

export const MONTHS = [
  { label: "Tháng 1", value: "1" },
  { label: "Tháng 2", value: "2" },
  { label: "Tháng 3", value: "3" },
  { label: "Tháng 4", value: "4" },
  { label: "Tháng 5", value: "5" },
  { label: "Tháng 6", value: "6" },
  { label: "Tháng 7", value: "7" },
  { label: "Tháng 8", value: "8" },
  { label: "Tháng 9", value: "9" },
  { label: "Tháng 10", value: "10" },
  { label: "Tháng 11", value: "11" },
  { label: "Tháng 12", value: "12" },
];

/**
 * A jar (or bottle, or gift box) of Récolte de Saison. The site shows it on the shop page, its own
 * page (/san-pham/<address>) and, when "On the home page" is ticked, on the home page. Prices are
 * the CMS's: the order form sends only which product and how many, and the CMS works out the total.
 */
export const RecolteProducts: CollectionConfig = {
  slug: "recolte-products",
  labels: { singular: "Product", plural: "Products" },
  defaultSort: "order",
  access: {
    read: publishedOrStaff,
    create: recolteCan("update"),
    update: recolteCan("update"),
    delete: recolteCan("delete"),
  },
  admin: {
    group: RECOLTE_GROUP,
    useAsTitle: "name",
    defaultColumns: ["name", "category", "price", "stock", "published"],
    hidden: hideRecolte,
    description: "Jams, sauces, syrups and gift boxes. Drafts (Published not ticked) stay off the site.",
  },
  fields: [
    {
      type: "tabs",
      tabs: [
        {
          label: "Product",
          fields: [
            {
              type: "row",
              fields: [
                { name: "name", type: "text", label: "Name (Vietnamese)", required: true, admin: { width: "34%", placeholder: "Mứt dâu Đà Lạt" } },
                { name: "nameEn", type: "text", label: "Name (English)", admin: { width: "33%", placeholder: "Đà Lạt strawberry jam" } },
                { name: "nameFr", type: "text", label: "Name on the label (French)", admin: { width: "33%", placeholder: "Confiture de fraises" } },
              ],
            },
            withEn({
              name: "tagline",
              type: "text",
              label: "One line",
              admin: { description: "Under the name on cards, e.g. “Dâu chín cây, ít đường, nấu chậm trong nồi đồng”." },
            }),
            {
              type: "row",
              fields: [
                { name: "price", type: "number", label: "Price (₫)", required: true, min: 0, admin: { width: "50%", step: 1000 } },
                { name: "comparePrice", type: "number", label: "Price before (₫)", min: 0, admin: { width: "50%", description: "Shown struck through when higher than Price." } },
              ],
            },
            withEn({ name: "size", type: "text", label: "Size", admin: { placeholder: "220g · hũ thủy tinh" } }),
            {
              name: "photos",
              type: "upload",
              relationTo: "media",
              hasMany: true,
              maxRows: 8,
              admin: { description: "The first is the cover. Without photos, the site draws a jar in the product's colour." },
            },
            richText("description", { label: "About it (Vietnamese)", description: "A few short paragraphs: the fruit, where it comes from, how it is cooked, how it tastes." }),
            richText("descriptionEn", { label: "About it (English)", description: "The same for the English site. Empty: it shows the Vietnamese." }),
          ],
        },
        {
          label: "Label & details",
          fields: [
            {
              type: "row",
              fields: [
                {
                  name: "color",
                  type: "text",
                  label: "Colour of the jam",
                  defaultValue: "#9b2335",
                  admin: { width: "50%", description: "A hex code, e.g. #9b2335. Used for the drawn jar and the label." },
                  validate: (v: unknown) => !v || /^#[0-9a-fA-F]{6}$/.test(String(v)) || "Use a hex code like #9b2335.",
                },
              ],
            },
            withEn({ name: "origin", type: "text", label: "Where the fruit is from", admin: { placeholder: "Đà Lạt, Lâm Đồng" } }),
            withEn({ name: "sugar", type: "text", label: "Sugar", admin: { placeholder: "Ít đường · 45%" } }),
            withEn({ name: "ingredients", type: "textarea", label: "Ingredients", admin: { rows: 2, placeholder: "Dâu tây 65%, đường mía, nước cốt chanh." } }),
            withEn({ name: "pairing", type: "textarea", label: "Good with", admin: { rows: 2, placeholder: "Bánh mì nướng bơ, sữa chua, phô mai dê, thịt nguội." } }),
            withEn({ name: "storage", type: "text", label: "Keeping", admin: { placeholder: "Sau khi mở: ngăn mát, dùng trong 3 tuần" } }),
            withEn({ name: "shelfLife", type: "text", label: "Shelf life", admin: { placeholder: "12 tháng chưa mở" } }),
            {
              name: "season",
              type: "select",
              hasMany: true,
              label: "In season",
              options: MONTHS,
              admin: { description: "The months the fruit is picked: the site's harvest calendar and the “Đang vào mùa” mark." },
            },
            {
              name: "badges",
              type: "select",
              hasMany: true,
              options: [
                { label: "Mới (New)", value: "new" },
                { label: "Số lượng có hạn (Limited batch)", value: "limited" },
                { label: "Bán chạy (Best seller)", value: "best" },
                { label: "Quà tặng (Gift)", value: "gift" },
                { label: "Không đường tinh luyện (No refined sugar)", value: "no-sugar" },
              ],
            },
          ],
        },
      ],
    },
    { name: "published", type: "checkbox", label: "Published", defaultValue: false, index: true, admin: { position: "sidebar" } },
    { name: "category", type: "relationship", relationTo: "recolte-categories", admin: { position: "sidebar" } },
    {
      name: "stock",
      type: "select",
      defaultValue: "in",
      options: [
        { label: "In stock", value: "in" },
        { label: "Few left", value: "low" },
        { label: "Sold out", value: "out" },
        { label: "Pre-order (next batch)", value: "preorder" },
      ],
      admin: { position: "sidebar", description: "Sold out: shown, but cannot be ordered." },
    },
    { name: "featured", type: "checkbox", label: "On the home page", defaultValue: false, admin: { position: "sidebar" } },
    { name: "batch", type: "text", label: "Batch", admin: { position: "sidebar", placeholder: "Mẻ 12 · 12/2026", description: "Printed on the drawn label." } },
    { name: "order", type: "number", defaultValue: 10, admin: { position: "sidebar", description: "Smaller comes first." } },
    slugField(),
    {
      name: "meta",
      type: "group",
      label: "Google",
      admin: { position: "sidebar" },
      fields: [
        { name: "title", type: "text", label: "Title in Google" },
        { name: "description", type: "textarea", label: "Description in Google", maxLength: 300 },
        { name: "titleEn", type: "text", label: "Title in Google (English)" },
        { name: "descriptionEn", type: "textarea", label: "Description in Google (English)", maxLength: 300 },
      ],
    },
  ],
};
