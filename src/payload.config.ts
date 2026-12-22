import { pageLinkFeature } from "./fields/pageLink";
import { textColorFeature } from "./fields/textColors";
import { mongooseAdapter } from "@payloadcms/db-mongodb";
import { lexicalEditor } from "@payloadcms/richtext-lexical";
import path from "path";
import { buildConfig } from "payload";
import { fileURLToPath } from "url";
import sharp from "sharp";
import { seoPlugin } from "@payloadcms/plugin-seo";

import { Users } from "./collections/Users";
import { multiTenantPlugin } from "@payloadcms/plugin-multi-tenant";
import { isSuperAdmin } from "./access/isSuperAdmin";
import type { Config } from "./payload-types";
import { getUserTenantIDs } from "./utilities/getUserTenantIDs";
import { generateSeoTitle, generateSeoDescription } from "./utilities/seo";
import { pageSeoField } from "./collections/Tenants/pageSeo";

import { Settings } from "./globals/Settings";
import HomeInformation from "./globals/HomeInformation";
import PrivacyPolicy from "./globals/PrivacyPolicy";

import Media from "./collections/Media";
import { Tenants } from "./collections/Tenants/Tenants";
import { ShopPosts } from "./collections/ShopPosts";
import { Customers } from "./collections/Customers";
import { Reservations } from "./collections/Reservations";
import { ClosedDays } from "./collections/ClosedDays";
import { startConfirmingFromSheet } from "./collections/Reservations/availability";
import { Articles } from "./collections/Articles";
import { DataRequests } from "./collections/DataRequests";
import { ContactMessages } from "./collections/ContactMessages";
import { SpinHistory } from "./collections/SpinHistory";
import { Vouchers } from "./collections/Vouchers";
import { VoucherReasons } from "./collections/VoucherReasons";
import { syncSpinReasons } from "./collections/VoucherReasons/syncSpinPrizes";
import { Roles } from "./collections/Roles";
import { seedRoles } from "./collections/Roles/seed";
import { AuditLogs } from "./collections/AuditLogs";
import { auditLogPlugin } from "./collections/AuditLogs/plugin";
import { RecolteCategories, RecolteOrders, RecolteProducts, RecolteSite } from "./collections/Recolte";

const filename = fileURLToPath(import.meta.url);
const dirname = path.dirname(filename);

// eslint-disable-next-line no-restricted-exports
export default buildConfig({
  sharp,
  i18n: {
    translations: {
      en: {
        custom: {
          // namespace can be anything you want
          key1: "Translation with {{variable}}", // translation
        },
        // override existing translation keys
        general: {
          payloadSettings: "Settings",
        },
      },
    },
  },
  admin: {
    user: "users",
    components: {
      beforeDashboard: ["@/components/Dashboard/TodaysReservationsWidget"],
      // SEO group in the sidebar (every logged-in admin user): the nightly SEO agent's to-dos and competitor research;
      // Rankings (live Google Search Console positions) for super admins only.
      afterNavLinks: ["@/components/admin/seo/SeoNav#SeoNav"],
      views: {
        seoTodos: { Component: "@/components/admin/seo/SeoTodosView#SeoTodosView", path: "/seo", exact: true },
        seoRankings: {
          Component: "@/components/admin/seo/SeoRankingsView#SeoRankingsView",
          path: "/seo/rankings",
          exact: true,
        },
        seoCompetitors: {
          Component: "@/components/admin/seo/SeoCompetitorsView#SeoCompetitorsView",
          path: "/seo/competitors",
          exact: true,
        },
      },
      providers: ["@/components/SessionKeeper#SessionKeeper"],
      graphics: {
        Logo: "@/graphics/Logo/index.tsx#Logos",
        Icon: "@/graphics/Logo/index.tsx#Logos",
      },
    },
    meta: {
      title: "House of Senses Admin Panel",
      titleSuffix: " | House of Senses",
      icons: [
        {
          rel: "icon",
          type: "image/svg+xml",
          url: "/favicon.svg",
        },
      ],
    },
  },
  collections: [
    Users,
    Media,
    Tenants,
    Articles,
    ShopPosts,
    Customers,
    Reservations,
    ClosedDays,
    ContactMessages,
    DataRequests,
    SpinHistory,
    Vouchers,
    VoucherReasons,
    Roles,
    AuditLogs,
    // Bonne Saison (bonnesaison.houseofsenses.vn): the jam & sauce brand's shop
    RecolteOrders,
    RecolteProducts,
    RecolteCategories,
  ],
  globals: [Settings, HomeInformation, PrivacyPolicy, RecolteSite],
  db: mongooseAdapter({
    url: process.env.DATABASE_URL as string,
  }),
  // db: postgresAdapter({
  //   pool: {
  //     connectionString: process.env.POSTGRES_URL,
  //   },
  // }),
  // Bring every branch's spin-prize voucher reasons up to date on start-up
  // (covers prizes that existed before the reasons were linked to the wheel)
  onInit: async (payload) => {
    // Website bookings that staff copied into the booking sheet become Confirmed
    startConfirmingFromSheet(payload);
    // Built-in roles, accounts still on the old fixed roles, stored permissions
    await seedRoles(payload).catch((err) => payload.logger.error({ err }, "Could not set up roles"));
    const { docs } = await payload.find({ collection: "tenants", pagination: false, depth: 0 });
    for (const tenant of docs) {
      await syncSpinReasons(payload, tenant).catch((err) =>
        payload.logger.error({ err }, `Could not sync spin reasons for ${tenant.name}`),
      );
    }
  },
  // Short rich texts (What's new, notes, guide, answers): no pictures (photos have their own
  // fields; only "How it began" takes pictures in its text), links to pages of the branch site
  editor: lexicalEditor({
    features: ({ defaultFeatures }) => [
      ...defaultFeatures.filter((f) => f.key !== "link" && f.key !== "upload"),
      pageLinkFeature(),
      textColorFeature(),
    ],
  }),

  graphQL: {
    schemaOutputFile: path.resolve(dirname, "generated-schema.graphql"),
  },

  secret: process.env.PAYLOAD_SECRET as string,
  typescript: {
    outputFile: path.resolve(dirname, "payload-types.ts"),
  },
  plugins: [
    seoPlugin({
      collections: ["tenants"],
      uploadsCollection: "media",
      tabbedUI: true,
      generateTitle: generateSeoTitle,
      generateDescription: generateSeoDescription,
      // Titles and descriptions for the branch's menu, booking, about, contact and gallery pages
      fields: ({ defaultFields }) => [...defaultFields, pageSeoField],
    }),
    multiTenantPlugin<Config>({
      collections: {},
      tenantField: {
        access: {
          read: () => true,
          update: ({ req }) => {
            if (isSuperAdmin(req.user)) {
              return true;
            }
            return getUserTenantIDs(req.user).length > 0;
          },
        },
      },
      tenantsArrayField: {
        includeDefaultField: false,
      },
      userHasAccessToAllTenants: (user) => isSuperAdmin(user),
    }),
    // Last, so it sees every collection: records who creates, changes and deletes what
    auditLogPlugin,
  ],
});
