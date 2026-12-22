import type { Access, CollectionBeforeChangeHook, CollectionConfig } from "payload";
import { allowAt, can, hideUnless } from "@/access/permissions";
import type { User } from "@/payload-types";
import { toMinutes } from "@/collections/Reservations/tables";

/**
 * Days a branch takes no bookings from the website: a private event, a holiday, a staff
 * party. Each record is one day, or a run of days when "Until" is filled in. The booking form
 * greys those days out and shows the note; the CMS refuses a website booking on them as well
 * (see `closedDateFor`, used by Reservations). Staff can still add a booking by hand.
 *
 * With "From" and "To" hours only those arrival times are locked and the rest of the day stays
 * bookable (see Reservations/availability.ts).
 *
 * Listed right under Reservations in the admin, with a link from the reservations calendar.
 * Whoever may change reservations at a branch may lock its days.
 */

export const RESTAURANT_TIME_ZONE = "Asia/Ho_Chi_Minh";

export type ClosedDate = { from?: string | null; to?: string | null; reason?: string | null; startTime?: string | null; endTime?: string | null };

/** "YYYY-MM-DD" of a moment, in Vietnam time */
export function restaurantDateKey(value: string | Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: RESTAURANT_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value));
}

/** The record that closes all of `dateKey` ("YYYY-MM-DD"), if any; records with hours close only part of it */
export function closedDateFor(rows: ClosedDate[] | null | undefined, dateKey: string): ClosedDate | null {
  for (const row of rows ?? []) {
    if (!row?.from || row.startTime || row.endTime) continue;
    const from = restaurantDateKey(row.from);
    const to = row.to ? restaurantDateKey(row.to) : from;
    if (dateKey >= from && dateKey <= (to < from ? from : to)) return row;
  }
  return null;
}

const shortDay = (value: string) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: RESTAURANT_TIME_ZONE,
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));

/** "18 Dec 2026 – 19 Dec 2026 · Private event": the record's name in lists and links */
const setTitle: CollectionBeforeChangeHook = ({ data, originalDoc }) => {
  const from = data.from ?? originalDoc?.from;
  const to = data.to === undefined ? originalDoc?.to : data.to;
  const reason = (data.reason === undefined ? originalDoc?.reason : data.reason)?.trim();
  if (from) {
    const start = (data.startTime === undefined ? originalDoc?.startTime : data.startTime)?.trim();
    const end = (data.endTime === undefined ? originalDoc?.endTime : data.endTime)?.trim();
    const hours = start && end ? ` ${start}–${end}` : start ? ` from ${start}` : end ? ` until ${end}` : "";
    const dates = to && shortDay(to) !== shortDay(from) ? `${shortDay(from)} – ${shortDay(to)}` : shortDay(from);
    const days = dates + hours;
    data.title = reason ? `${days} · ${reason}` : days;
  }
  return data;
};

const branchId = (value: unknown) =>
  value && typeof value === "object" ? String((value as { id: unknown }).id) : value ? String(value) : null;

/** New record: the branch must be one where the person may change reservations */
const createAccess: Access = ({ req, data }) => {
  const user = req.user as User | null;
  if (!data) return can(user, "reservations", "update");
  return can(user, "reservations", "update", branchId(data.branch));
};

const validateTime = (value: unknown) =>
  !value || toMinutes(value as string) !== null ? true : "Write the time as 18:00";

const dayPicker = { date: { pickerAppearance: "dayOnly" as const, displayFormat: "dd MMM yyyy" } };

export const ClosedDays: CollectionConfig = {
  slug: "closed-days",
  labels: { singular: "Day or time without bookings", plural: "Days without bookings" },
  access: {
    // The website reads them to grey the days out; signed-in staff see their branches
    read: (args) => !args.req.user || allowAt("reservations", "read")(args),
    create: createAccess,
    update: allowAt("reservations", "update"),
    delete: allowAt("reservations", "update"),
  },
  hooks: { beforeChange: [setTitle] },
  defaultSort: "-from",
  admin: {
    useAsTitle: "title",
    hidden: hideUnless("reservations"),
    defaultColumns: ["title", "branch", "from", "to"],
    description:
      "A private event, a holiday, a full house: add the day (or a run of days) and the booking form greys it out and shows the note. To lock only part of a day, fill in the hours too. Bookings added by staff in the admin are still allowed. Past days can stay; they are ignored.",
  },
  fields: [
    {
      name: "branch",
      type: "relationship",
      relationTo: "tenants",
      required: true,
      index: true,
    },
    {
      type: "row",
      fields: [
        {
          name: "from",
          label: "Day",
          type: "date",
          required: true,
          index: true,
          admin: { width: "50%", ...dayPicker },
        },
        {
          name: "to",
          label: "Until (optional)",
          type: "date",
          validate: (value: unknown, { siblingData }: { siblingData: Partial<ClosedDate> }) => {
            if (!value || !siblingData?.from) return true;
            return restaurantDateKey(value as string) >= restaurantDateKey(siblingData.from)
              ? true
              : "“Until” must be the same day as “Day” or later";
          },
          admin: {
            width: "50%",
            description: "For more than one day in a row; the last day closed.",
            ...dayPicker,
          },
        },
      ],
    },
    {
      type: "row",
      fields: [
        {
          name: "startTime",
          label: "From (optional)",
          type: "text",
          validate: validateTime,
          admin: { width: "50%", placeholder: "18:00", description: "Only for part of the day: the first arrival time that is locked." },
        },
        {
          name: "endTime",
          label: "To (optional)",
          type: "text",
          validate: (value: unknown, { siblingData }: { siblingData: Partial<ClosedDate> }) => {
            const ok = validateTime(value);
            if (ok !== true || !value) return ok;
            const start = toMinutes(siblingData?.startTime);
            return start === null || toMinutes(value as string)! > start ? true : "“To” must be later than “From”";
          },
          admin: { width: "50%", placeholder: "20:00", description: "Guests can arrive again from this time. Leave both empty to close the whole day." },
        },
      ],
    },
    {
      name: "reason",
      label: "Note for guests",
      type: "text",
      maxLength: 80,
      admin: {
        placeholder: "Private event",
        description: "Shown next to the day on the booking form. Optional.",
      },
    },
    {
      name: "title",
      type: "text",
      admin: { hidden: true },
    },
  ],
};
