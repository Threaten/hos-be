import type { Tab } from "payload";

/**
 * Days a branch takes no bookings from the website: a private event, a holiday, a staff
 * party. Each row is one day, or a run of days when "Until" is filled in. The booking form
 * greys those days out and shows the note; the CMS refuses a booking on them as well
 * (see `closedDateFor`, used by Reservations). Staff can still add a booking by hand.
 */

export const RESTAURANT_TIME_ZONE = "Asia/Ho_Chi_Minh";

export type ClosedDate = { from?: string | null; to?: string | null; reason?: string | null };

/** "YYYY-MM-DD" of a moment, in Vietnam time */
export function restaurantDateKey(value: string | Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: RESTAURANT_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value));
}

/** The closed-days row that covers `dateKey` ("YYYY-MM-DD"), if any */
export function closedDateFor(rows: ClosedDate[] | null | undefined, dateKey: string): ClosedDate | null {
  for (const row of rows ?? []) {
    if (!row?.from) continue;
    const from = restaurantDateKey(row.from);
    const to = row.to ? restaurantDateKey(row.to) : from;
    if (dateKey >= from && dateKey <= (to < from ? from : to)) return row;
  }
  return null;
}

const dayPicker = { date: { pickerAppearance: "dayOnly" as const, displayFormat: "dd MMM yyyy" } };

export const bookingsTab: Tab = {
  label: "Bookings",
  description: "Days this branch takes no bookings from the website.",
  fields: [
    {
      name: "closedDates",
      type: "array",
      label: "Days without bookings",
      labels: { singular: "Closed day", plural: "Closed days" },
      admin: {
        initCollapsed: false,
        description:
          "A private event, a holiday, a full house: add the day (or a run of days) and the booking form greys it out and shows the note. Bookings made by staff here in the admin are still allowed. Past days can stay; they are ignored.",
        components: { RowLabel: "@/collections/Tenants/ClosedDateRowLabel#ClosedDateRowLabel" },
      },
      fields: [
        {
          type: "row",
          fields: [
            {
              name: "from",
              label: "Day",
              type: "date",
              required: true,
              admin: { width: "33%", ...dayPicker },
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
                width: "33%",
                description: "For more than one day in a row; the last day closed.",
                ...dayPicker,
              },
            },
            {
              name: "reason",
              label: "Note for guests",
              type: "text",
              maxLength: 80,
              admin: {
                width: "34%",
                placeholder: "Private event",
                description: "Shown next to the day on the booking form. Optional.",
              },
            },
          ],
        },
      ],
    },
  ],
};
