import { TextStateFeature } from "@payloadcms/richtext-lexical";

/**
 * Text colour in rich text (owner 2026-12-14). Only the key is stored with the text; the site
 * draws each key with its own colour (fe app/components/textColors.ts: keep the keys in step).
 * "Branch colour" follows the branch: Red Bistro red, Blue Bistro blue.
 */
export const textColorFeature = () =>
  TextStateFeature({
    state: {
      color: {
        brand: { label: "Branch colour", css: { color: "#7a0000" } },
        ink: { label: "Black", css: { color: "#2b2826" } },
        grey: { label: "Grey", css: { color: "#6b6662" } },
        red: { label: "Red", css: { color: "#b42318" } },
        green: { label: "Green", css: { color: "#2f6b3a" } },
        blue: { label: "Blue", css: { color: "#1f4f8f" } },
        gold: { label: "Gold", css: { color: "#9a6700" } },
      },
    },
  });
