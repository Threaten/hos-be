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
      { label: "Dark grey", value: "#3d3936" },
      { label: "Grey", value: "#6b6662" },
      { label: "Light grey", value: "#a8a29e" },
      { label: "White", value: "#fbfaf8" },
      { label: "Red", value: "#c62828" },
      { label: "Crimson", value: "#8e1b1b" },
      { label: "Orange", value: "#e0661b" },
      { label: "Gold", value: "#b8860b" },
      { label: "Yellow", value: "#e6b800" },
      { label: "Olive", value: "#6b7a1f" },
      { label: "Green", value: "#2e7d32" },
      { label: "Teal", value: "#00796b" },
      { label: "Sky blue", value: "#2a8fd1" },
      { label: "Blue", value: "#1f4f8f" },
      { label: "Navy", value: "#14284b" },
      { label: "Purple", value: "#6a3d9a" },
      { label: "Pink", value: "#d6457a" },
      { label: "Rose", value: "#e89aa8" },
      { label: "Brown", value: "#7a4a2a" },
      { label: "Beige", value: "#cdb89a" },
    ],
  });
