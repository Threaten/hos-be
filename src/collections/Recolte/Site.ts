import type { GlobalConfig } from "payload";
import { richText } from "../../fields/richTextField";
import { RECOLTE_GROUP, hideRecolte, recolteCan } from "./access";
import { withEn } from "./en";
import { ONLINE_METHODS } from "./payments";

/**
 * Everything on bonnesaison.houseofsenses.vn that is not a product: the home page's words and
 * photos, the story, how the jams are made, ideas for using them, gifts, questions, delivery
 * and payment, contacts. Empty fields fall back to the site's own wording.
 */
export const RecolteSite: GlobalConfig = {
  slug: "recolte-site",
  label: "Site & checkout",
  access: { read: () => true, update: recolteCan("update") },
  admin: { group: RECOLTE_GROUP, hidden: hideRecolte },
  fields: [
    {
      name: "shopOpen",
      type: "checkbox",
      label: "Shop open: take orders from the website",
      defaultValue: false,
      admin: {
        description:
          "Unticked, the website says the shop is opening soon and every order from the public is refused; staff can still add orders here. Ticked, buyers can order: at once in the system, and the website's pages follow within a minute or two. Before opening, check the prices, the delivery fee and the ways to pay (Delivery & payment), above all Simulated payments.",
      },
    },
    {
      type: "tabs",
      tabs: [
        {
          label: "Home page",
          fields: [
            {
              name: "announcement",
              type: "group",
              label: "Announcement bar",
              fields: [
                { name: "enabled", type: "checkbox", label: "Show it", defaultValue: true },
                withEn({ name: "message", type: "text", admin: { placeholder: "Miễn phí giao hàng nội thành TP.HCM cho đơn từ 500.000 ₫" } }),
              ],
            },
            {
              name: "hero",
              type: "group",
              fields: [
                withEn({ name: "eyebrow", type: "text", label: "Small line above", admin: { placeholder: "Atelier de confitures · Sài Gòn" } }),
                withEn({ name: "title", type: "textarea", label: "Headline", admin: { rows: 2, placeholder: "Mùa nào thức nấy, đóng trong một hũ." } }),
                withEn({ name: "text", type: "textarea", label: "Text under it", admin: { rows: 3 } }),
                { name: "image", type: "upload", relationTo: "media", admin: { description: "A wide, bright photo: jars on a table, fruit, the copper pot." } },
              ],
            },
            {
              name: "promises",
              type: "array",
              label: "What we promise",
              maxRows: 6,
              admin: { description: "Short lines under the headline, e.g. Trái cây Việt theo mùa · Ít đường · Không chất bảo quản." },
              fields: [
                withEn({ name: "title", type: "text", required: true }),
                withEn({ name: "text", type: "textarea", admin: { rows: 2 } }),
              ],
            },
            {
              name: "process",
              type: "array",
              label: "How it is made",
              maxRows: 6,
              admin: { description: "The steps from the farm to the jar (Hái · Nấu · Đóng hũ)." },
              fields: [
                withEn({ name: "title", type: "text", required: true }),
                withEn({ name: "text", type: "textarea", admin: { rows: 2 } }),
                { name: "image", type: "upload", relationTo: "media" },
              ],
            },
            {
              name: "pairings",
              type: "array",
              label: "Ideas for using it",
              maxRows: 8,
              admin: { description: "Little recipes and pairings: with cheese, yoghurt, a cocktail, a roast…" },
              fields: [
                withEn({ name: "title", type: "text", required: true }),
                withEn({ name: "text", type: "textarea", admin: { rows: 3 } }),
                { name: "image", type: "upload", relationTo: "media" },
                { name: "product", type: "relationship", relationTo: "recolte-products", admin: { description: "The jar it uses, linked from the idea." } },
              ],
            },
            {
              name: "gifts",
              type: "group",
              label: "Gifts & companies",
              fields: [
                withEn({ name: "title", type: "text", admin: { placeholder: "Quà biếu theo mùa" } }),
                withEn({ name: "text", type: "textarea", admin: { rows: 3 } }),
                { name: "image", type: "upload", relationTo: "media" },
              ],
            },
          ],
        },
        {
          label: "Story",
          fields: [
            withEn({ name: "storyTitle", type: "text", label: "Title", admin: { placeholder: "Một căn bếp, bốn mùa trái cây" } }),
            richText("story", { label: "The story (Vietnamese)", description: "Who makes it, why, how it began with House of Senses." }),
            richText("storyEn", { label: "The story (English)", description: "Empty: the English site shows the Vietnamese." }),
            { name: "storyImage", type: "upload", relationTo: "media" },
            withEn({ name: "signature", type: "text", label: "Signed", admin: { placeholder: "— Bếp Bonne Saison, House of Senses" } }),
          ],
        },
        {
          label: "Questions",
          fields: [
            {
              name: "faq",
              type: "array",
              label: "Questions & answers",
              fields: [
                withEn({ name: "question", type: "text", required: true }),
                withEn({ name: "answer", type: "textarea", required: true, admin: { rows: 3 } }),
              ],
            },
          ],
        },
        {
          label: "Delivery & payment",
          fields: [
            {
              type: "row",
              fields: [
                { name: "shippingFee", type: "number", label: "Delivery fee (₫)", defaultValue: 30000, min: 0, admin: { width: "50%" } },
                { name: "freeShippingFrom", type: "number", label: "Free delivery from (₫)", defaultValue: 500000, min: 0, admin: { width: "50%", description: "0: never free." } },
              ],
            },
            withEn({ name: "shippingNote", type: "textarea", label: "Delivery note", admin: { rows: 2, placeholder: "Giao trong 1–2 ngày ở TP.HCM, 3–5 ngày tỉnh khác. Hũ được bọc chống vỡ." } }),
            { name: "pickupAddress", type: "text", label: "Pick-up address", admin: { description: "Leave empty to turn off “Pick up”.", placeholder: "Red Bistro, 146/6E Võ Thị Sáu, phường Xuân Hòa, TP.HCM" } },
            { name: "cod", type: "checkbox", label: "Cash on delivery", defaultValue: true },
            {
              name: "bank",
              type: "group",
              label: "Bank transfer",
              admin: { description: "Filled in, buyers can pay by transfer and the order page shows a VietQR code with the amount and order number." },
              fields: [
                {
                  type: "row",
                  fields: [
                    { name: "bankId", type: "text", label: "Bank code (VietQR)", admin: { width: "33%", placeholder: "VCB, TCB, MB, ACB…" } },
                    { name: "accountNumber", type: "text", label: "Account number", admin: { width: "33%" } },
                    { name: "accountName", type: "text", label: "Account name", admin: { width: "34%" } },
                  ],
                },
              ],
            },
            {
              name: "online",
              type: "group",
              label: "Wallets & cards",
              admin: {
                description:
                  "MoMo, ZaloPay, VNPay and cards are not connected to a real gateway yet. While Simulated payments is ticked, buyers who choose one go through a practice payment page and the order is marked paid (simulated). Untick it before taking real orders: the wallets and cards then leave the checkout until a gateway is connected (collections/Recolte/payments.ts).",
              },
              fields: [
                { name: "sandbox", type: "checkbox", label: "Simulated payments", defaultValue: true },
                {
                  type: "row",
                  fields: ONLINE_METHODS.map((m) => ({ name: m.value, type: "checkbox" as const, label: m.label, defaultValue: true, admin: { width: "25%" } })),
                },
              ],
            },
          ],
        },
        {
          label: "Contacts & Google",
          fields: [
            {
              type: "row",
              fields: [
                { name: "phone", type: "text", admin: { width: "33%" } },
                { name: "zalo", type: "text", label: "Zalo number", admin: { width: "33%" } },
                { name: "email", type: "email", admin: { width: "34%" } },
              ],
            },
            {
              type: "row",
              fields: [
                { name: "instagram", type: "text", label: "Instagram link", admin: { width: "50%" } },
                { name: "facebook", type: "text", label: "Facebook link", admin: { width: "50%" } },
              ],
            },
            { name: "logo", type: "upload", relationTo: "media", admin: { description: "Without one, the site sets the name in its own type." } },
            withEn({ name: "metaTitle", type: "text", label: "Title in Google" }),
            withEn({ name: "metaDescription", type: "textarea", label: "Description in Google", maxLength: 300 }),
            { name: "shareImage", type: "upload", relationTo: "media", label: "Picture when shared" },
          ],
        },
      ],
    },
  ],
};
