import type { Field } from "payload";

/**
 * Bonne Saison is in Vietnamese and English (bonnesaison.houseofsenses.vn/en). Each text an editor
 * writes gets an English twin beside it, named <name>En: the English site shows the twin, or the
 * Vietnamese text while the twin is empty. (The CMS has no locales of its own, so this keeps the
 * change inside the Bonne Saison collections.)
 */
type Named = Extract<Field, { name: string }>;

const labelOf = (f: Named) => (typeof f.label === "string" ? f.label : f.name.charAt(0).toUpperCase() + f.name.slice(1));

/** The English twin of a field: same kind, never required, no Vietnamese placeholder */
export const enOf = (f: Named): Field =>
  ({
    ...f,
    name: `${f.name}En`,
    label: `${labelOf(f)} (English)`,
    required: false,
    index: false,
    unique: false,
    defaultValue: undefined,
    validate: undefined,
    admin: { ...(f.admin ?? {}), placeholder: undefined, description: undefined, width: "50%" },
  }) as Field;

/** A field and its English twin side by side */
export const withEn = (f: Named): Field => ({
  type: "row",
  fields: [{ ...f, label: `${labelOf(f)} (Vietnamese)`, admin: { ...(f.admin ?? {}), width: "50%" } } as Field, enOf(f)],
});
