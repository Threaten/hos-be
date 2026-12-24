import { APIError, type CollectionBeforeChangeHook, type CollectionBeforeValidateHook, type Field, type PayloadRequest } from "payload";

/**
 * Who a form from the website is from. The site sends the name and phone number with the form; the server checks
 * them and finds or makes the customer itself, so the list of customers never has to be open to the public.
 */

export const NAME_MAX = 120;

export const refuse = (message: string) => new APIError(message, 400, undefined, true);

/** One line, single spaces; null when it is not a name (empty, one letter, no letters, far too long) */
export function cleanName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.normalize("NFC").replace(/\s+/g, " ").trim();
  return name.length >= 2 && name.length <= NAME_MAX && /\p{L}/u.test(name) ? name : null;
}

/**
 * One number, one way of writing it, so a guest is found again and can be messaged later:
 * - Vietnamese numbers, which come first: "+84 912.345.678" → "0912345678"
 * - other countries, typed with + or 00 and the country code: "+1 (415) 555-2671" → "+14155552671"
 * Without + or 00 a number is always read as Vietnamese. Null when it is neither. The website has the same rule.
 */
export function cleanPhone(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 40) return null;
  const typed = value.trim().replace(/[\s.()-]/g, "").replace(/^00/, "+");
  const phone = typed.replace(/^\+?84(?=0?[2-9])0?/, "0");
  if (/^0[35789]\d{8}$/.test(phone) || /^02\d{9}$/.test(phone)) return phone;
  return /^\+(?!84)[1-9]\d{7,14}$/.test(typed) ? typed : null;
}

export const guestFields: Field[] = [
  {
    name: "guestName",
    label: "Name given",
    type: "text",
    admin: {
      readOnly: true,
      condition: (data) => Boolean(data?.guestName),
      description: "The name typed on the website. It can differ from the customer's when a phone number is shared.",
    },
  },
  // Only carries the number to the server: it is kept on the customer
  { name: "guestPhone", type: "text", virtual: true, access: { read: () => false }, admin: { hidden: true } },
];

export async function findCustomer(req: PayloadRequest, phone: string) {
  const { docs } = await req.payload.find({
    collection: "customers",
    // +84 for numbers typed into the admin that way
    where: { customerPhone: { in: phone.startsWith("0") ? [phone, `+84${phone.slice(1)}`] : [phone] } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
    req,
  });
  return docs[0] ?? null;
}

/** Checks the name, the phone number and the branch of a form sent by the website, before anything is saved */
export const checkGuest: CollectionBeforeValidateHook = async ({ data, operation, req }) => {
  if (operation !== "create" || req.user || !data) return data;
  const name = cleanName(data.guestName);
  if (!name) throw refuse("Please give your name.");
  const phone = cleanPhone(data.guestPhone);
  if (!phone) throw refuse("Please give a valid phone number.");
  await openBranch(req, data.branch);
  return { ...data, guestName: name, guestPhone: phone, customer: undefined, status: "Pending" };
};

/** The branch a form is for; refused when there is no such branch */
export async function openBranch(req: PayloadRequest, id: unknown) {
  const branch =
    typeof id === "string" && /^[a-f0-9]{24}$/i.test(id)
      ? await req.payload.findByID({ collection: "tenants", id, depth: 0, overrideAccess: true, disableErrors: true, req })
      : null;
  if (!branch) throw refuse("Please choose a branch.");
  return branch;
}

/** Ties the form to its customer. Runs last, so a form that is refused leaves no customer behind. */
export const saveGuest: CollectionBeforeChangeHook = async ({ data, operation, req }) => {
  const { guestPhone, ...rest } = data;
  if (operation !== "create" || req.user || !guestPhone) return rest;
  let customer = await findCustomer(req, guestPhone);
  if (!customer) {
    customer = await req.payload
      .create({ collection: "customers", data: { customerName: rest.guestName, customerPhone: guestPhone }, depth: 0, overrideAccess: true, req })
      .catch(async (err) => {
        // Two forms from a new guest at the same moment: the other one made the customer
        const made = await findCustomer(req, guestPhone);
        if (!made) throw err;
        return made;
      });
  }
  return { ...rest, customer: customer.id };
};
