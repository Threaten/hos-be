import { createServerFeature } from "@payloadcms/richtext-lexical";

import type { TextColorProps } from "@/components/admin/richText/TextColor.client";

/**
 * Text colour in rich text (owner 2026-12-14: any colour). The colour is stored as the text's
 * style ("color: #1f4f8f"); fe app/components/textColors.tsx draws it. "Branch colour" is stored
 * as var(--text-brand, …) so it follows the branch: Red Bistro red, Blue Bistro blue.
 */
const TextColorFeature = createServerFeature<TextColorProps, TextColorProps, TextColorProps>({
  key: "textColor",
  feature: ({ props }) => ({
    ClientFeature: "@/components/admin/richText/TextColor.client#TextColorFeatureClient",
    clientFeatureProps: props,
  }),
});

export const textColorFeature = () =>
  TextColorFeature({
    presets: [
      { label: "Branch colour", value: "var(--text-brand, #7a0000)" },
      { label: "Black", value: "#2b2826" },
      { label: "Grey", value: "#6b6662" },
      { label: "White", value: "#fbfaf8" },
    ],
  });
