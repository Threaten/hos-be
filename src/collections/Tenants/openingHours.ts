import type { Field, TextField } from "payload";

/** "15:30–23:30": two times, any dash. Empty is allowed. */
const validateHours = (value: unknown) => {
  if (!value || typeof value !== "string" || !value.trim()) return true;
  return /^\s*\d{1,2}[:.h]?\d{0,2}\s*(?:–|—|-|to)\s*\d{1,2}[:.h]?\d{0,2}\s*$/i.test(value)
    ? true
    : 'Write the hours as "opening–closing", e.g. 15:30–23:30';
};

export const openingHours: TextField = {
  name: "openingHours",
  label: "Opening hours",
  type: "text",
  validate: validateHours,
  admin: {
    placeholder: "15:30–23:30",
    width: "50%",
    description: "Every day, or Monday to Friday when weekend hours are filled in.",
  },
};

export const weekendHours: TextField = {
  name: "weekendHours",
  label: "Weekend hours (Saturday and Sunday)",
  type: "text",
  validate: validateHours,
  admin: {
    placeholder: "16:00–23:30",
    width: "50%",
    description: "Optional. Leave empty when the weekend is the same as weekdays.",
  },
};

/** Both fields side by side in "Visit & contact" */
export const openingHoursRow: Field = { type: "row", fields: [openingHours, weekendHours] };
