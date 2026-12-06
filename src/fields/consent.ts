import type { CollectionBeforeValidateHook, Field } from "payload";

/**
 * The guest's consent to the processing of their details, given by sending a form from the
 * website under the consent line ("By sending this form, you agree to our Privacy Policy").
 * The server stamps the time and the policy version itself, so the record can't be made up
 * by the browser.
 */
export const consentField: Field = {
  name: "consent",
  type: "group",
  admin: {
    position: "sidebar",
    description: "Recorded when the guest sent the form on the website.",
  },
  fields: [
    {
      name: "dataProcessing",
      label: "Agreed to the privacy policy",
      type: "checkbox",
      defaultValue: false,
      admin: { readOnly: true },
    },
    {
      name: "recordedAt",
      label: "Agreed on",
      type: "date",
      admin: { readOnly: true, date: { pickerAppearance: "dayAndTime", displayFormat: "dd MMM yyyy HH:mm" } },
    },
    {
      name: "policyVersion",
      label: "Policy version",
      type: "text",
      admin: { readOnly: true, description: "The policy's \"Last updated\" date at that moment." },
    },
    {
      name: "language",
      type: "text",
      admin: { readOnly: true },
    },
  ],
};

type ConsentInput = { dataProcessing?: unknown; language?: unknown } | null | undefined;

/**
 * For forms sent by the public website (no one signed in): when the form was sent under the
 * consent line, stamp when and under which policy version. Staff adding a record by hand in
 * the admin are not recorded as consent.
 */
export const recordConsent: CollectionBeforeValidateHook = async ({ data, operation, req }) => {
  if (operation !== "create" || req.user || !data) return data;
  const given = data.consent as ConsentInput;
  if (given?.dataProcessing !== true) {
    data.consent = undefined;
    return data;
  }
  let policyVersion = "";
  try {
    const policy = (await req.payload.findGlobal({ slug: "privacy-policy", depth: 0, req })) as {
      en?: { updatedOn?: string | null } | null;
      vi?: { updatedOn?: string | null } | null;
    };
    const lang = given.language === "vi" ? "vi" : "en";
    policyVersion = policy?.[lang]?.updatedOn ?? policy?.en?.updatedOn ?? "";
  } catch {
    // The record still keeps the time; the version is only missing if the policy can't be read
  }
  data.consent = {
    dataProcessing: true,
    recordedAt: new Date().toISOString(),
    policyVersion,
    language: given.language === "vi" ? "vi" : "en",
  };
  return data;
};
