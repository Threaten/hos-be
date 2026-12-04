import { LinkFeature } from "@payloadcms/richtext-lexical";
import type { TextField } from "payload";

/**
 * Links in rich text go to the site's own pages, picked from a list, or to a full address typed
 * in (the page fills in the address). `enabledCollections` adds links to records that have a page
 * on the site; anything else (users, customers…) is never offered.
 */
export const SITE_PAGES = [
  { label: "Home", value: "/" },
  { label: "Menu", value: "/menu" },
  { label: "Book a table", value: "/reservation" },
  { label: "Our story", value: "/about" },
  { label: "Gallery", value: "/gallery" },
  { label: "Contact", value: "/contact" },
];

export const pageLinkFeature = ({
  pages = SITE_PAGES,
  enabledCollections = [],
}: { pages?: Array<{ label: string; value: string }>; enabledCollections?: string[] } = {}) =>
  LinkFeature({
    enabledCollections: enabledCollections as never,
    fields: ({ defaultFields }) => [
      ...defaultFields.flatMap((field) => {
        if (!("name" in field) || field.name !== "url") return [field];
        const url = field as TextField;
        return [
          {
            name: "page",
            label: "Page",
            type: "select" as const,
            options: pages,
            admin: {
              description: "A page of the site. Or leave it empty and type an address below.",
              condition: (_: unknown, sibling: { linkType?: string }) => sibling?.linkType !== "internal",
            },
          },
          {
            ...url,
            label: "Or an address",
            required: false,
            admin: {
              ...url.admin,
              description: "A full address such as https://…, when no page is picked above.",
              condition: (_: unknown, sibling: { linkType?: string; page?: string }) => sibling?.linkType !== "internal" && !sibling?.page,
            },
            hooks: {
              ...url.hooks,
              beforeValidate: [
                ({ value, siblingData }) => (siblingData?.linkType !== "internal" && siblingData?.page ? siblingData.page : value),
              ],
            },
            validate: (value: unknown, options: { siblingData?: { page?: string; linkType?: string } }) =>
              options?.siblingData?.linkType === "internal" || options?.siblingData?.page || (typeof value === "string" && value.trim())
                ? true
                : "Pick a page or type an address",
          } as TextField,
        ];
      }),
    ],
  });
