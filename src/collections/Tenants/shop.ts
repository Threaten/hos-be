import type { Tab } from "payload";
import { richText } from "../../fields/richTextField";

/**
 * A small shop that belongs to the branch and shares its address (owner 2026-12-15: The Butter
 * Club, the bakery downstairs at Red Bistro). It gets one page on the branch site, in English at
 * /<page address> and in Vietnamese at /vi/<page address>: a showcase of every kind of bake it makes
 * (with the shop's own prices), where the ones on today (ticked by the SEO agent from the shop's
 * Threads post of the day, or by hand) stand out and the rest are faded. Later, if it grows into a
 * café with its own menu, it can become a branch of its own.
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
          name: "bakes",
          type: "array",
          label: "Our bakes",
          labels: { singular: "Bake", plural: "Bakes" },
          admin: {
            description:
              "The kinds of bakes the shop makes, for its page: name, a line about it, the price and its photos. Drag to change the order.",
          },
          fields: [
            {
              type: "row",
              fields: [
                { name: "nameVi", type: "text", label: "Name (Vietnamese)", required: true, admin: { width: "40%", placeholder: "Tart trứng" } },
                { name: "name", type: "text", label: "Name (English)", admin: { width: "40%", description: "Leave empty when it is the same." } },
                { name: "price", type: "text", label: "Price", admin: { width: "20%", placeholder: "20.000 ₫" } },
              ],
            },
            {
              type: "row",
              fields: [
                { name: "noteVi", type: "textarea", label: "About it (Vietnamese)", admin: { width: "50%", rows: 2 } },
                { name: "note", type: "textarea", label: "About it (English)", admin: { width: "50%", rows: 2 } },
              ],
            },
            {
              type: "row",
              fields: [
                {
                  name: "photos",
                  type: "upload",
                  relationTo: "media",
                  hasMany: true,
                  maxRows: 8,
                  label: "Photos",
                  admin: { width: "50%", description: "One or more; with several, they slide on the page. Without any, the shop's logo stands in. Drag to change the order." },
                },
                {
                  name: "today",
                  type: "checkbox",
                  label: "On today",
                  admin: { width: "50%", description: "Shown first and in full on the page; the bakes not ticked are shown faded after them. Stays ticked until changed. The SEO agent ticks these from the shop's Threads post of the day." },
                },
              ],
            },
          ],
        },
        {
          name: "pricesFromThreads",
          type: "checkbox",
          label: "Prices from Threads",
          defaultValue: true,
          admin: {
            description:
              "When ticked, a price that the shop's Threads post of the day gives for a bake replaces the price above (only for bakes already in the list). Untick to keep the prices typed here.",
          },
        },
        {
          name: "todayDate",
          type: "date",
          label: "Ticks set on",
          admin: {
            readOnly: true,
            date: { pickerAppearance: "dayAndTime" },
            description: "Set by itself whenever the \"On today\" ticks change. The ticks stand until changed; with none ticked, every bake is shown in full.",
          },
          hooks: {
            beforeChange: [
              ({ value, siblingData, originalDoc }) => {
                const ticked = (bakes: unknown) =>
                  ((bakes as { id?: string; nameVi?: string; today?: boolean }[] | undefined) ?? [])
                    .filter((b) => b?.today)
                    .map((b) => b.id ?? b.nameVi)
                    .join("|");
                const before = ticked((originalDoc as { shop?: { bakes?: unknown } } | undefined)?.shop?.bakes);
                const after = ticked((siblingData as { bakes?: unknown })?.bakes);
                return after !== before ? new Date().toISOString() : value;
              },
            ],
          },
        },
        {
          name: "topbar",
          type: "group",
          label: "Announcement bar",
          admin: {
            description: "The shop's own strip above the header, on its page only. The branch's announcement is not shown there.",
          },
          fields: [
            { name: "enabled", type: "checkbox", label: "Show announcement", defaultValue: false },
            {
              type: "row",
              fields: [
                {
                  name: "message",
                  type: "text",
                  admin: { width: "50%", description: "One short sentence.", condition: (_, siblingData) => siblingData?.enabled },
                },
                {
                  name: "messageVi",
                  type: "text",
                  label: "Message (Vietnamese)",
                  admin: { width: "50%", description: "Leave empty to show the English one.", condition: (_, siblingData) => siblingData?.enabled },
                },
              ],
            },
          ],
        },
        {
          name: "logo",
          type: "upload",
          relationTo: "media",
          admin: {
            description:
              "The shop's logo on a transparent background (PNG). It is shown in black, in place of the name at the top of the shop page and in its header.",
          },
        },
        {
          name: "photos",
          type: "upload",
          relationTo: "media",
          hasMany: true,
          maxRows: 12,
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
              label: "Note under the bakes",
              defaultValue: "The bakes change with the day. Come downstairs and see what came out of the oven today.",
              admin: { width: "50%", description: "One short line under the list of bakes on the shop page." },
            },
            {
              name: "noNewsVi",
              type: "text",
              label: "Note under the bakes (Vietnamese)",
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
