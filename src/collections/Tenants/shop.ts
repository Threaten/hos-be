import type { Tab } from "payload";
import { richText } from "../../fields/richTextField";

/**
 * A small shop that belongs to the branch and shares its address (owner 2026-12-15: The Butter
 * Club, the bakery downstairs at Red Bistro). It gets one page on the branch site, in English at
 * /<page address> and in Vietnamese at /vi/<page address>. Its bakes change with the day, so the
 * page shows the shop's latest Threads posts (collection "Shop posts", filled in by the SEO agent
 * from Threads every hour) instead of a fixed menu. Later, if it grows into a café with its own
 * menu, it can become a branch of its own.
 */
export const shopTab: Tab = {
  label: "Shop downstairs",
  description: "A small shop at the same address (e.g. The Butter Club bakery): one page on this branch's site.",
  fields: [
    {
      name: "shop",
      type: "group",
      label: false,
      fields: [
        { name: "enabled", type: "checkbox", label: "Show the shop page", defaultValue: false },
        {
          type: "row",
          fields: [
            { name: "name", type: "text", label: "Shop name", defaultValue: "The Butter Club", admin: { width: "50%" } },
            {
              name: "slug",
              type: "text",
              label: "Page address",
              defaultValue: "butter-club",
              admin: {
                width: "50%",
                description: "Letters, numbers and dashes. The page is at /butter-club and /vi/butter-club.",
              },
              validate: (value: unknown) =>
                !value || /^[a-z0-9]+(-[a-z0-9]+)*$/.test(String(value)) || "Use lowercase letters, numbers and dashes only.",
            },
          ],
        },
        {
          type: "row",
          fields: [
            { name: "kind", type: "text", label: "What it is", defaultValue: "The bakery downstairs", admin: { width: "50%" } },
            { name: "kindVi", type: "text", label: "What it is (Vietnamese)", defaultValue: "Tiệm bánh dưới lầu", admin: { width: "50%" } },
          ],
        },
        richText("intro", { label: "About the shop", description: "A few short paragraphs: who bakes, what, how." }),
        richText("introVi", { label: "About the shop (Vietnamese)", description: "Written in Vietnamese, not translated word for word." }),
        {
          type: "row",
          fields: [
            { name: "hours", type: "text", label: "Opening hours", admin: { width: "50%", placeholder: "e.g. Tue–Sun, from 9:00 until sold out" } },
            { name: "hoursVi", type: "text", label: "Opening hours (Vietnamese)", admin: { width: "50%" } },
          ],
        },
        {
          name: "today",
          type: "group",
          label: "Today's bakes",
          admin: {
            description:
              "What came out of the oven, for the shop page and the Red Bistro home page. Shown on the day it is dated and the next day, then hidden until it is updated.",
          },
          fields: [
            { name: "date", type: "date", label: "Baked on", admin: { date: { pickerAppearance: "dayOnly", displayFormat: "dd/MM/yyyy" } } },
            {
              name: "items",
              type: "array",
              label: "Bakes",
              labels: { singular: "Bake", plural: "Bakes" },
              fields: [
                {
                  type: "row",
                  fields: [
                    { name: "nameVi", type: "text", label: "Name (Vietnamese)", required: true, admin: { width: "40%", placeholder: "Pâté chaud" } },
                    { name: "name", type: "text", label: "Name (English)", admin: { width: "40%", description: "Leave empty when it is the same." } },
                    { name: "price", type: "text", label: "Price", admin: { width: "20%", placeholder: "35.000 ₫" } },
                  ],
                },
              ],
            },
          ],
        },
        {
          name: "photos",
          type: "upload",
          relationTo: "media",
          hasMany: true,
          maxRows: 8,
          admin: { description: "Real photos of the shop and its bakes. The first is the large one." },
        },
        {
          type: "row",
          fields: [
            { name: "threads", type: "text", label: "Threads", admin: { width: "50%", placeholder: "https://www.threads.com/@…" } },
            { name: "instagram", type: "text", label: "Instagram", admin: { width: "50%", placeholder: "https://www.instagram.com/…" } },
          ],
        },
        {
          type: "row",
          fields: [
            {
              name: "noNews",
              type: "text",
              label: "When there is no recent post",
              defaultValue: "The bakes change with the day. Come downstairs and see what came out of the oven today.",
              admin: { width: "50%", description: "Shown when the shop has not posted for 5 days." },
            },
            {
              name: "noNewsVi",
              type: "text",
              label: "When there is no recent post (Vietnamese)",
              defaultValue: "Bánh mỗi ngày mỗi khác. Mời bạn ghé xuống lầu xem hôm nay lò có những gì.",
              admin: { width: "50%" },
            },
          ],
        },
        {
          type: "collapsible",
          label: "Search engines",
          admin: { initCollapsed: true },
          fields: [
            {
              type: "row",
              fields: [
                { name: "metaTitle", type: "text", label: "Search title", admin: { width: "50%" } },
                { name: "metaTitleVi", type: "text", label: "Search title (Vietnamese)", admin: { width: "50%" } },
              ],
            },
            {
              type: "row",
              fields: [
                { name: "metaDescription", type: "textarea", label: "Search description", admin: { width: "50%" } },
                { name: "metaDescriptionVi", type: "textarea", label: "Search description (Vietnamese)", admin: { width: "50%" } },
              ],
            },
          ],
        },
      ],
    },
  ],
};
