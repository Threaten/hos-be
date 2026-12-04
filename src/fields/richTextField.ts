import type { RichTextField } from "payload";

/**
 * Rich text for the longer texts of a branch (What's new text, the note beside the story, the
 * guide and its answers). Editors get the usual rich text box; the SEO agent and older data may
 * still send plain text, which is turned into rich text on save: every line is a paragraph.
 */

type LexicalNode = { type?: string; text?: string; children?: LexicalNode[] };
type LexicalState = { root: LexicalNode };

const paragraph = (text: string) => ({
  type: "paragraph",
  version: 1,
  format: "",
  indent: 0,
  direction: "ltr",
  textFormat: 0,
  textStyle: "",
  children: [{ type: "text", version: 1, text, format: 0, detail: 0, mode: "normal", style: "" }],
});

/** Plain text as rich text: one paragraph per non-empty line */
export function textToLexical(text: string): LexicalState {
  const lines = text
    .replace(/\r\n/g, "\n")
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
  return {
    root: { type: "root", version: 1, format: "", indent: 0, direction: "ltr", children: lines.map(paragraph) } as LexicalNode,
  } as LexicalState;
}

/** The words in a rich text value (or a plain string), for "is it empty?" checks */
export function richTextPlain(value: unknown): string {
  if (typeof value === "string") return value;
  const walk = (node?: LexicalNode): string =>
    !node ? "" : (node.text ?? "") + (node.children ?? []).map(walk).join(node.type === "root" ? "\n" : "");
  return walk((value as LexicalState | null)?.root);
}

export function richText(
  name: string,
  options: { label?: string; description?: string; validate?: RichTextField["validate"] } = {},
): RichTextField {
  return {
    name,
    type: "richText",
    ...(options.label ? { label: options.label } : {}),
    admin: options.description ? { description: options.description } : {},
    ...(options.validate ? { validate: options.validate } : {}),
    hooks: {
      beforeValidate: [({ value }) => (typeof value === "string" ? (value.trim() ? textToLexical(value) : null) : value)],
    },
  };
}
