import type { CollectionConfig, Field } from "payload";
import { openingHoursRow } from "./openingHours";
import { tableBooking } from "./tableBooking";
import { guideTab, vietnameseTab } from "./guide";
import { shopTab } from "./shop";
import { richText, richTextPlain } from "../../fields/richTextField";
import { pageLinkFeature } from "../../fields/pageLink";
import { textColorFeature } from "../../fields/textColors";

import {
  FixedToolbarFeature,
  HeadingFeature,
  HorizontalRuleFeature,
  InlineToolbarFeature,
  lexicalEditor,
  EXPERIMENTAL_TableFeature,
} from "@payloadcms/richtext-lexical";

import { isSuperAdminAccess } from "@/access/isSuperAdmin";
import { updateAndDeleteAccess } from "./access/updateAndDelete";
import { hideUnless } from "@/access/permissions";
import { syncSpinReasonsAfterChange } from "../VoucherReasons/syncSpinPrizes";

/**
 * A branch ("home") of House of Senses. Each one is served on its own
 * subdomain and every page of that site is filled from this document.
 *
 * The admin is grouped into tabs that follow the public site from top to
 * bottom.
 *
 * Photos live in `photoSets`: each set is one filter of the home page photo
 * index and the Gallery page ("The room", "The table", "Moments"…). This
 * replaces the old fixed lists (heroImagesList, shortAboutCollages) and the
 * separate Gallery collection; src/scripts/migratePhotoSets.ts moves
 * existing content over.
 */

/** Several photos picked or uploaded at once, kept in the order given */
const photos = (name: string, label: string, description: string, extra: Partial<Field> = {}): Field =>
  ({
    name,
    label,
    type: "upload",
    relationTo: "media",
    hasMany: true,
    filterOptions: { mimeType: { contains: "image" } },
    admin: { description },
    ...extra,
  }) as Field;

const HEX_COLOR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

export const Tenants: CollectionConfig = {
  slug: "tenants",
  labels: { singular: "Branch", plural: "Branches" },
  access: {
    create: isSuperAdminAccess,
    // Removing a whole branch is for super admins
    delete: isSuperAdminAccess,
    read: () => true,
    update: updateAndDeleteAccess,
  },
  admin: {
    useAsTitle: "name",
    defaultColumns: ["name", "status", "domain", "openingHours"],
    hidden: hideUnless("branch"),
  },
  hooks: {
    // Lucky wheel prizes double as voucher reasons ("30% off - from Spin")
    afterChange: [syncSpinReasonsAfterChange],
    beforeValidate: [
      ({ data }) => {
        // 0,0 is the default the number inputs fall back to, not a real place
        // (it is in the Gulf of Guinea). Store "no coordinates" instead so the
        // site locates the branch by its address.
        const loc = data?.location;
        if (loc && !Number(loc.latitude) && !Number(loc.longitude)) {
          data.location = { latitude: null, longitude: null };
        }
        return data;
      },
    ],
  },
  fields: [
    {
      type: "tabs",
      tabs: [
        // ─── Branch ──────────────────────────────────────────────────────
        {
          label: "Branch",
          description: "Who this branch is and how it looks across its site.",
          fields: [
            {
              type: "row",
              fields: [
                {
                  name: "name",
                  type: "text",
                  required: true,
                  admin: {
                    width: "50%",
                    description:
                      "Shown in lowercase as the wordmark in the header and footer, and in the Homes list.",
                  },
                },
                {
                  name: "domain",
                  type: "text",
                  required: true,
                  unique: true,
                  index: true,
                  admin: {
                    width: "50%",
                    placeholder: "red-bistro",
                    description:
                      "Subdomain of houseofsenses.vn, e.g. red-bistro → red-bistro.houseofsenses.vn.",
                  },
                },
              ],
            },
            {
              type: "row",
              fields: [
                {
                  name: "otherNames",
                  label: "Other names",
                  type: "text",
                  hasMany: true,
                  admin: {
                    width: "50%",
                    description:
                      "Other names guests know the branch by, e.g. Red Bistro. Google reads them so a search for any of them finds this site.",
                  },
                },
                {
                  name: "otherDomains",
                  label: "Other addresses",
                  type: "text",
                  hasMany: true,
                  admin: {
                    width: "50%",
                    description:
                      "Other subdomains that should open this site, e.g. red-bistro. Visitors and Google are sent to the main address above.",
                  },
                },
              ],
            },
            {
              type: "row",
              fields: [
                {
                  name: "mainColor",
                  type: "text",
                  label: "Branch colour",
                  validate: (value: unknown) =>
                    !value || HEX_COLOR.test(String(value)) || "Use a hex colour such as #81180E.",
                  admin: {
                    width: "50%",
                    placeholder: "#81180E",
                    description:
                      "The only accent colour on the site: headline, links, buttons and the menu wheel. Pick something dark enough to read on cream.",
                  },
                },
                {
                  name: "logo",
                  type: "upload",
                  relationTo: "media",
                  admin: {
                    width: "50%",
                    description:
                      "Used on the houseofsenses.vn welcome page and in search/social previews. The branch site itself uses the name as its wordmark.",
                  },
                },
              ],
            },
            {
              name: "topbarNotification",
              type: "group",
              label: "Announcement bar",
              admin: {
                description: "A strip in the branch colour above the header, on every page.",
              },
              fields: [
                {
                  name: "enabled",
                  type: "checkbox",
                  label: "Show announcement",
                  defaultValue: false,
                },
                {
                  name: "message",
                  type: "text",
                  admin: {
                    description: "Keep it to one short sentence; it wraps on phones.",
                    condition: (_, siblingData) => siblingData?.enabled,
                  },
                },
                {
                  name: "messageVi",
                  type: "text",
                  label: "Message (Vietnamese)",
                  admin: {
                    description: "Shown on the Vietnamese pages (/vi). Leave empty to show the English message there too.",
                    condition: (_, siblingData) => siblingData?.enabled,
                  },
                },
              ],
            },
          ],
        },

        // ─── Home page ───────────────────────────────────────────────────
        {
          label: "Home page",
          description: "Top to bottom: headline, photo index, the house, follow along.",
          fields: [
            {
              type: "collapsible",
              label: "Headline",
              fields: [
                {
                  name: "heroTitle",
                  label: "Headline",
                  type: "text",
                  required: true,
                  admin: {
                    placeholder: "red_bistro",
                    description:
                      "The very large words at the top, shown in lowercase. Use an underscore where the line should break, e.g. red_bistro.",
                  },
                },
                {
                  name: "heroSubtitle",
                  label: "Tagline",
                  type: "text",
                  required: true,
                  admin: {
                    description:
                      "Small capitals beside the headline. Also repeated under the wordmark in the footer.",
                  },
                },
                {
                  name: "heroDescription",
                  label: "Introduction",
                  type: "textarea",
                  required: true,
                  admin: {
                    description:
                      "Two or three sentences beside the headline, followed by today's hours and the address. Also used as the search description.",
                  },
                },
              ],
            },
            {
              type: "collapsible",
              label: "The house",
              admin: {
                description: "The short story section under the photos.",
              },
              fields: [
                {
                  name: "shortAboutTitle",
                  label: "Statement",
                  type: "text",
                  required: true,
                  admin: { description: "One sentence, shown large." },
                },
                {
                  name: "shortAboutText",
                  label: "Statement text",
                  type: "text",
                  required: true,
                  admin: {
                    description:
                      "A line under the statement. Hidden if it repeats the introduction word for word.",
                  },
                },
                {
                  type: "row",
                  fields: [
                    {
                      name: "galleryTitle",
                      label: "Note title",
                      type: "text",
                      admin: {
                        width: "50%",
                        description: "Small heading beside the statement, above the Our story / Menu buttons.",
                      },
                    },
                    richText("galleryText", { label: "Note text" }),
                  ],
                },
              ],
            },
            {
              type: "collapsible",
              label: "Visit block",
              admin: {
                initCollapsed: true,
                description:
                  "The “Visit” invitation that closes the home, About, Menu, Gallery and Contact pages.",
              },
              fields: [
                {
                  name: "ctaTitle",
                  label: "Title",
                  type: "text",
                  admin: { placeholder: "Come and stay a while" },
                },
                {
                  name: "ctaText",
                  label: "Text",
                  type: "text",
                },
              ],
            },
          ],
        },

        // ─── What's new ──────────────────────────────────────────────────
        // (stored as "newMenu": it began as new-menu posters; moving tabs keeps the data)
        {
          label: "What's new",
          fields: [
            {
              name: "newMenu",
              label: "What's new",
              type: "array",
              labels: { singular: "Slide", plural: "Slides" },
              admin: {
                initCollapsed: true,
                description:
                  "News, events or new dishes. When there is at least one slide, they open in a pop-up the first time someone visits the home page. A slide can be a poster, a title and text, or both.",
              },
              fields: [
                {
                  name: "src",
                  label: "Image",
                  type: "upload",
                  relationTo: "media",
                  admin: { description: "Optional. A poster or photo." },
                },
                { name: "title", type: "text", admin: { placeholder: "e.g. New autumn menu" } },
                richText("text", {
                  description: "Optional. A few lines about it: what, when, price.",
                  // A slide needs something to show
                  validate: (value: unknown, { siblingData }: { siblingData: Record<string, unknown> }) =>
                    richTextPlain(value).trim() || siblingData?.src || siblingData?.title ? true : "Add an image, a title or some text",
                }),
              ],
            },
          ],
        },

        // ─── Photos ──────────────────────────────────────────────────────
        {
          label: "Photos",
          description:
            "Each set is one filter on the home page photo index and the Gallery page, in this order, after “All”. Name the sets however suits the branch. The first photo of the first set is the social share image unless the SEO tab sets one.",
          fields: [
            {
              name: "photoSets",
              label: "Photo sets",
              type: "array",
              maxRows: 8,
              labels: { singular: "Set", plural: "Sets" },
              admin: {
                initCollapsed: true,
                components: { RowLabel: "@/collections/Tenants/PhotoSetRowLabel#PhotoSetRowLabel" },
              },
              fields: [
                {
                  name: "title",
                  type: "text",
                  required: true,
                  maxLength: 32,
                  admin: {
                    placeholder: "The room",
                    description: "Filter name, e.g. The room, The table, Moments, Private dining.",
                  },
                },
                photos(
                  "photos",
                  "Photos",
                  "Drag to reorder. A photo's Caption (set on the photo itself) shows under it and in the viewer, and doubles as alt text.",
                  { required: true },
                ),
              ],
            },
          ],
        },

        // ─── About page ──────────────────────────────────────────────────
        {
          label: "About page",
          fields: [
            {
              type: "row",
              fields: [
                {
                  name: "aboutTitle",
                  label: "Headline",
                  type: "text",
                  admin: { width: "50%", placeholder: "about red bistro" },
                },
                {
                  name: "aboutSubtitle",
                  label: "Introduction",
                  type: "text",
                  admin: { width: "50%" },
                },
              ],
            },
            {
              name: "aboutusHero",
              label: "Lead photo",
              type: "upload",
              relationTo: "media",
              required: true,
              admin: {
                description:
                  "Shown wide (16:9) under the headline.",
              },
            },
            photos(
              "aboutPhotos",
              "Story photos",
              "Shown between the passages of “How it began”, one beside every few paragraphs, in this order. If there are fewer than the story needs, photos from the photo sets fill in.",
              { maxRows: 12 },
            ),
            {
              name: "aboutus",
              label: "How it began",
              type: "richText",
              editor: lexicalEditor({
                features: ({ defaultFeatures }) => [
                  ...defaultFeatures.filter((f) => f.key !== "link"),
                  HeadingFeature({ enabledHeadingSizes: ["h1", "h2", "h3", "h4", "h5", "h6"] }),
                  FixedToolbarFeature({}),
                  InlineToolbarFeature(),
                  HorizontalRuleFeature(),
                  pageLinkFeature(),
                  textColorFeature(),
                  EXPERIMENTAL_TableFeature(),
                ],
              }),
            },
          ],
        },

        // ─── Menu ────────────────────────────────────────────────────────
        {
          label: "Menu",
          fields: [
            {
              name: "menu",
              label: "Menu file",
              type: "upload",
              relationTo: "media",
              admin: {
                description:
                  "A PDF, opened as a flip book on the Menu page. A single image works too.",
              },
            },
            {
              name: "menuPages",
              label: "Menu pages (images)",
              type: "array",
              labels: { singular: "Page", plural: "Pages" },
              admin: {
                initCollapsed: true,
                description:
                  "Optional. Upload each page as an image, in order, to use instead of the file above. Sharper on phones than a PDF.",
              },
              fields: [{ name: "image", type: "upload", relationTo: "media", required: true }],
            },
            {
              name: "menuText",
              label: "Menu as text",
              type: "textarea",
              admin: {
                rows: 16,
                description:
                  "Optional. The dishes as text, shown in the \"Text\" tab of the Menu page and read by search engines. A line starting with \"## \" starts a category, e.g. \"## Salads\"; every other line is one dish as \"Name | short description | price\" (description and price optional). Put ♥ after a name to mark a most-loved dish, as the hearts on the printed menu do, e.g. \"Kobe Steak ♥ | ... | 315\". Prices are in thousands of đồng, written as on the printed menu (165, not 165.000); say so in a note line. A line starting with \"> \" is a note shown above the dishes, e.g. \"> Prices do not include 8% VAT\".",
              },
            },
          ],
        },

        // ─── Guide & FAQ, Vietnamese page (search) ───────────────────────
        guideTab,
        vietnameseTab,
        shopTab,

        // ─── Visit & contact ─────────────────────────────────────────────
        {
          label: "Visit & contact",
          description: "Shown in the header, home headline, footer map and contacts, and on the Contact and Reservation pages.",
          fields: [
            openingHoursRow,
            tableBooking,
            {
              name: "address",
              type: "text",
              admin: {
                description: "Also what the footer map and every “directions” link search for.",
              },
            },
            {
              name: "location",
              type: "group",
              label: "Map coordinates",
              admin: {
                description:
                  "Optional. Only used for search engines. Leave both empty unless you have the exact numbers; 0, 0 is cleared on save.",
              },
              fields: [
                {
                  type: "row",
                  fields: [
                    {
                      name: "latitude",
                      type: "number",
                      min: -90,
                      max: 90,
                      admin: { width: "50%", placeholder: "10.7769", step: 0.000001 },
                    },
                    {
                      name: "longitude",
                      type: "number",
                      min: -180,
                      max: 180,
                      admin: { width: "50%", placeholder: "106.7009", step: 0.000001 },
                    },
                  ],
                },
              ],
            },
            {
              type: "row",
              fields: [
                { name: "phone", type: "text", admin: { width: "50%" } },
                { name: "email", type: "email", admin: { width: "50%" } },
              ],
            },
            {
              name: "priceRange",
              label: "Price range per person",
              type: "text",
              admin: {
                placeholder: "250.000–500.000 ₫",
                description: "What one guest usually spends. Only used for search engines (Google may show it next to the name). Leave empty if unsure.",
              },
            },
            {
              type: "collapsible",
              label: "Social links",
              admin: {
                description:
                  "Full profile URLs. Each one filled in becomes an icon in the footer and a big link in “Follow along”.",
              },
              fields: [
                {
                  type: "row",
                  fields: [
                    { name: "instagram", type: "text", admin: { width: "50%", placeholder: "https://instagram.com/…" } },
                    { name: "facebook", type: "text", admin: { width: "50%", placeholder: "https://facebook.com/…" } },
                  ],
                },
                {
                  type: "row",
                  fields: [
                    { name: "tiktok", type: "text", admin: { width: "50%", placeholder: "https://tiktok.com/@…" } },
                    { name: "youtube", type: "text", admin: { width: "50%", placeholder: "https://youtube.com/@…" } },
                  ],
                },
                {
                  type: "row",
                  fields: [
                    { name: "threads", type: "text", admin: { width: "50%", placeholder: "https://www.threads.com/@…" } },
                  ],
                },
              ],
            },
          ],
        },

        // ─── Lucky wheel ─────────────────────────────────────────────────
        {
          label: "Lucky wheel",
          fields: [
            {
              name: "spinWheelPrizes",
              type: "array",
              label: "Prizes",
              labels: { singular: "Prize", plural: "Prizes" },
              minRows: 2,
              maxRows: 12,
              defaultValue: [
                { label: "Free Dessert" },
                { label: "10% Off" },
                { label: "Free Cocktail" },
                { label: "5% Off" },
                { label: "Free Starter" },
                { label: "3% Off" },
                { label: "Free Drink" },
                { label: "Chef's Surprise" },
              ],
              admin: {
                description:
                  "One slice of the wheel each, in this order; every slice is equally likely. Keep labels short (two or three words). Name a prize “Try Again” for a no-win slice.",
              },
              fields: [
                {
                  name: "label",
                  type: "text",
                  label: "Prize",
                  required: true,
                  maxLength: 24,
                },
              ],
            },
          ],
        },
      ],
    },

    // ─── Sidebar ───────────────────────────────────────────────────────────
    {
      name: "status",
      type: "select",
      required: true,
      defaultValue: "open",
      options: [
        { label: "Open", value: "open" },
        { label: "Closed", value: "closed" },
        { label: "Temporarily closed", value: "temporarily-closed" },
      ],
      admin: {
        position: "sidebar",
        description:
          "“Temporarily closed” shows “We'll be back soon” everywhere instead of today's hours.",
      },
    },
    {
      name: "allowPublicRead",
      type: "checkbox",
      admin: {
        description:
          "If checked, logging in is not required to read. Useful for building public pages.",
        position: "sidebar",
      },
      defaultValue: false,
      index: true,
    },
  ],
};
