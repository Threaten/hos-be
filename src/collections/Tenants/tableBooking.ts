import type { Field } from "payload";
import { sheetCsvUrl } from "@/collections/Reservations/availability";

/** When the website stops taking bookings for a time because every table is taken */
export const tableBooking: Field = {
  name: "tableBooking",
  type: "group",
  label: "Tables and fully booked times",
  admin: {
    description:
      "The booking form greys out the times with no free table. To lock a time by hand, add it under Reservations › Days without bookings. Staff can always add a booking in the admin.",
  },
  fields: [
    {
      type: "row",
      fields: [
        {
          name: "tables",
          label: "Number of tables",
          type: "number",
          min: 1,
          admin: { width: "33%", placeholder: "10", step: 1, description: "Leave empty to take bookings without counting tables." },
        },
        {
          name: "turnMinutes",
          label: "Minutes per visit",
          type: "number",
          min: 15,
          defaultValue: 120,
          admin: { width: "33%", step: 5, description: "How long a party keeps its table." },
        },
        {
          name: "seatsPerTable",
          label: "Guests per table",
          type: "number",
          min: 1,
          defaultValue: 4,
          admin: { width: "33%", step: 1, description: "A bigger party takes two tables or more." },
        },
      ],
    },
    {
      type: "row",
      fields: [
        {
          name: "sheetUrl",
          label: "Booking sheet (Google Sheets link)",
          type: "text",
          // The sheet has guests' names: the link is for signed-in staff only
          access: { read: ({ req }) => Boolean(req.user) },
          validate: (value: unknown) =>
            !value || sheetCsvUrl(value as string) ? true : "Paste the link of a Google Sheet (https://docs.google.com/spreadsheets/…)",
          admin: {
            width: "67%",
            description:
              "Bookings in the sheet take a table too. Open the tab with all bookings (Note bàn) and copy the link from there. Read every 3 minutes; the website never changes the sheet. A website booking copied there under the same name is counted once; write “hủy” in the note to free the table.",
          },
        },
        {
          name: "sheetOutlet",
          label: "This branch in the sheet",
          type: "text",
          access: { read: ({ req }) => Boolean(req.user) },
          admin: { width: "33%", placeholder: "Red", description: "As written in the outlet column (H)." },
        },
      ],
    },
  ],
};
