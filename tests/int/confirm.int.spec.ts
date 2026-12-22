import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Payload } from "payload";

/** Writes bookings, so only ever against a throwaway database on this computer */
const local = /^mongodb:\/\/(127\.0\.0\.1|localhost)[:/]/.test(process.env.DATABASE_URL ?? "");

describe.skipIf(!local)("bookings copied into the sheet", () => {
  let payload: Payload;
  const ids: Record<string, string> = {};
  const realFetch = globalThis.fetch;
  const asked: string[] = [];

  beforeAll(async () => {
    const { getPayload } = await import("payload");
    payload = await getPayload({ config: (await import("@/payload.config")).default });
    const branch = await payload.db.create({
      collection: "tenants",
      data: { name: "Red", domain: `red-${Date.now()}`, tableBooking: { tables: 10, sheetOutlet: "Red", sheetUrl: "https://docs.google.com/spreadsheets/d/abcdefghijklmnopqrstuvwxyz/edit#gid=0" } },
    });
    let phone = Date.now();
    const book = async (key: string, name: string, time: string, status: "Pending" | "Cancelled" = "Pending") => {
      const customer = await payload.create({ collection: "customers", data: { customerName: name, customerPhone: `09${String(phone++).slice(-8)}` } as never });
      const doc = await payload.create({
        collection: "reservations",
        data: { customer: customer.id, reservationDateTime: `2099-12-24T${time}:00+07:00`, numberOfGuests: 2, branch: branch.id as string, status },
        user: { id: "f".repeat(24), collection: "users" } as never,
      });
      ids[key] = doc.id;
    };
    await book("copied", "Nguyễn Bảo Trân", "18:00");
    await book("notCopied", "Phạm Thu Hà", "18:00");
    await book("cancelledInSheet", "Lê Mỹ", "19:00");
    await book("cancelledHere", "Tú Viên", "19:00", "Cancelled");
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) =>
      asked.push(String(url)) && String(url).includes("docs.google.com")
        ? new Response("x\n24/12/2099,18:15,bao tran,2,,,,Red\n24/12/2099,19:00,Lê Mỹ,2,,,khách hủy,Red\n24/12/2099,19:00,Tú Viên,2,,,,Red", { headers: { "content-type": "text/csv" } })
        : realFetch(url, init),
    );
  }, 60_000);
  afterAll(() => vi.unstubAllGlobals());

  it("become Confirmed; all others keep their status", async () => {
    const { confirmFromSheet } = await import("../../src/collections/Reservations/availability");
    expect(await confirmFromSheet(payload)).toBe(1);
    const status = async (key: string) => (await payload.findByID({ collection: "reservations", id: ids[key]!, depth: 0 })).status;
    expect(await status("copied")).toBe("Confirmed");
    expect(await status("notCopied")).toBe("Pending");
    expect(await status("cancelledInSheet")).toBe("Pending");
    expect(await status("cancelledHere")).toBe("Cancelled");
    expect(await confirmFromSheet(payload)).toBe(0);
    // No Telegram or Zalo message about it: the sheet is all that was asked for
    expect(asked.filter((url) => !url.includes("docs.google.com"))).toEqual([]);
  });
});
