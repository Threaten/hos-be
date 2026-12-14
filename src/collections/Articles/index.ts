import type { Access, CollectionAfterChangeHook, CollectionBeforeValidateHook, CollectionConfig, Where } from "payload";
import { lexicalEditor } from "@payloadcms/richtext-lexical";
import { allowAt, can, hideUnless } from "@/access/permissions";
import { pageLinkFeature } from "@/fields/pageLink";
import { textColorFeature } from "@/fields/textColors";
import type { User } from "@/payload-types";

/**
 * A branch's articles ("journal"): date nights, birthdays, client dinners, family meals,
 * year-end parties, what is on the menu this season. Each article is written in one language:
 * Vietnamese articles are served at /vi/bai-viet/<slug>, English ones at /journal/<slug>,
 * each with a list page, so people searching in either language land on a real page.
 *
 * Drafts stay private until published. Whoever may edit a branch's website may write its
 * articles (the SEO agent included).
 */

/** "Nhà hàng hẹn hò Quận 3" → "nha-hang-hen-ho-quan-3" */
export function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");
}

const branchId = (value: unknown) =>
  value && typeof value === "object" ? String((value as { id: unknown }).id) : value ? String(value) : null;

/** A slug from the title when none is given; one address per branch and language */
const checkSlug: CollectionBeforeValidateHook = async ({ data, originalDoc, req }) => {
  if (!data) return data;
  const title = data.title ?? originalDoc?.title;
  data.slug = slugify(String(data.slug || title || ""));
  const branch = branchId(data.branch ?? originalDoc?.branch);
  const language = data.language ?? originalDoc?.language ?? "vi";
  if (!data.slug || !branch) return data;
  const { docs } = await req.payload.find({
    collection: "articles",
    where: {
      and: [
        { slug: { equals: data.slug } },
        { branch: { equals: branch } },
        { language: { equals: language } },
        ...(originalDoc?.id ? [{ id: { not_equals: originalDoc.id } }] : []),
      ],
    },
    limit: 1,
    depth: 0,
    draft: true,
    overrideAccess: true,
    req,
  });
  if (docs.length) data.slug = `${data.slug}-${Date.now().toString(36).slice(-4)}`;
  return data;
};

/**
 * The two language versions of an article point at each other: setting "The same article in
 * the other language" on one sets it on the other too, and clears the old partner's link.
 */
const pairTranslation: CollectionAfterChangeHook = async ({ doc, previousDoc, req, context }) => {
  if (context?.pairing) return doc;
  const now = branchId(doc.translation);
  const before = branchId(previousDoc?.translation);
  if (now === before) return doc;
  const set = async (id: string, value: string | null) => {
    try {
      await req.payload.update({
        collection: "articles",
        id,
        data: { translation: value },
        depth: 0,
        overrideAccess: true,
        context: { pairing: true },
        req,
      });
    } catch {
      // The other article is gone: nothing to link back
    }
  };
  if (before) await set(before, null);
  if (now) await set(now, String(doc.id));
  return doc;
};

/** New article: the branch must be one whose website the person may edit */
const createAccess: Access = ({ req, data }) => {
  const user = req.user as User | null;
  if (!data) return can(user, "branch", "update");
  return can(user, "branch", "update", branchId(data.branch));
};

/** The public site sees published articles; staff see their branches' drafts too */
const readAccess: Access = (args) =>
  args.req.user ? allowAt("branch", "update")(args) : { _status: { equals: "published" } };

export const Articles: CollectionConfig = {
  slug: "articles",
  labels: { singular: "Article", plural: "Articles" },
  versions: { drafts: true, maxPerDoc: 20 },
  defaultSort: "-publishedAt",
  access: {
    read: readAccess,
    create: createAccess,
    update: allowAt("branch", "update"),
    delete: allowAt("branch", "update"),
  },
  hooks: { beforeValidate: [checkSlug], afterChange: [pairTranslation] },
  admin: {
    useAsTitle: "title",
    hidden: hideUnless("branch"),
    defaultColumns: ["title", "branch", "language", "publishedAt", "_status"],
    description:
      "Articles on the branch website: Vietnamese ones at /vi/bai-viet, English ones at /journal. Write about real evenings, dishes and occasions; every claim must be true for the branch.",
  },
  fields: [
    {
      name: "title",
      type: "text",
      required: true,
      admin: { description: "The heading on the page. Say what the article is about, in the words people search with." },
    },
    {
      name: "excerpt",
      label: "Summary",
      type: "textarea",
      maxLength: 300,
      admin: {
        rows: 3,
        description: "One or two sentences under the heading, in lists, and in search results when no search description is set.",
      },
    },
    {
      name: "cover",
      label: "Cover photo",
      type: "upload",
      relationTo: "media",
      admin: { description: "A real photo of the branch, its food or its guests." },
    },
    {
      name: "body",
      type: "richText",
      required: true,
      // Articles may hold photos between paragraphs; links go to pages of the branch site
      editor: lexicalEditor({
        features: ({ defaultFeatures }) => [...defaultFeatures.filter((f) => f.key !== "link"), pageLinkFeature(), textColorFeature()],
      }),
    },
    {
      type: "collapsible",
      label: "Search engines",
      admin: { initCollapsed: true },
      fields: [
        {
          name: "metaTitle",
          label: "Search title",
          type: "text",
          maxLength: 70,
          admin: { description: "Optional. The title in Google results; the heading is used when empty." },
        },
        {
          name: "metaDescription",
          label: "Search description",
          type: "textarea",
          maxLength: 170,
          admin: { rows: 2, description: "Optional. The text under the title in Google results; the summary is used when empty." },
        },
      ],
    },

    // ─── Sidebar ───────────────────────────────────────────────────────────
    {
      name: "branch",
      type: "relationship",
      relationTo: "tenants",
      required: true,
      index: true,
      admin: { position: "sidebar" },
    },
    {
      name: "language",
      type: "select",
      required: true,
      defaultValue: "vi",
      index: true,
      options: [
        { label: "Tiếng Việt", value: "vi" },
        { label: "English", value: "en" },
      ],
      admin: { position: "sidebar", description: "The language the article is written in." },
    },
    {
      name: "translation",
      label: "Same article in the other language",
      type: "relationship",
      relationTo: "articles",
      // Same branch, the other language
      filterOptions: ({ data }): Where => ({
        and: [
          { branch: { equals: branchId(data?.branch) } },
          { language: { not_equals: data?.language ?? "vi" } },
        ],
      }),
      admin: {
        position: "sidebar",
        description: "The English or Vietnamese version of this article. The two pages link to each other, and search engines show each reader their language.",
      },
    },
    {
      name: "slug",
      label: "Address",
      type: "text",
      index: true,
      admin: {
        position: "sidebar",
        description: "The end of the web address, e.g. nha-hang-hen-ho-quan-3. Made from the title when empty.",
      },
    },
    {
      name: "publishedAt",
      label: "Date",
      type: "date",
      required: true,
      defaultValue: () => new Date().toISOString(),
      index: true,
      admin: { position: "sidebar", date: { pickerAppearance: "dayOnly", displayFormat: "dd MMM yyyy" } },
    },
  ],
};
