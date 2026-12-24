import { beforeAll, describe, expect, it } from "vitest";
import type { Payload } from "payload";
import { cleanName, cleanPhone } from "@/fields/guest";

describe("names and phone numbers", () => {
  it("takes short names and refuses what is not a name", () => {
    expect([" An ", "Nguyễn  Văn A", "Lê"].map(cleanName)).toEqual(["An", "Nguyễn Văn A", "Lê"]);
    expect(["", " ", "A", "12345", "...", "x".repeat(121), null, { $ne: "" }].map(cleanName)).toEqual(Array(8).fill(null));
  });
  it("takes other countries' numbers with their country code, and never a wrong Vietnamese one", () => {
    expect(["+1 (415) 555-2671", "0014155552671", "+82 10-1234-5678", "+65 9123 4567", "+33 6 12 34 56 78"].map(cleanPhone)).toEqual([
      "+14155552671",
      "+14155552671",
      "+821012345678",
      "+6591234567",
      "+33612345678",
    ]);
    expect(["+84 912 345", "+84 112 345 678", "+0 123 456 789", "+1 234", `+1${"2".repeat(15)}`, "++14155552671"].map(cleanPhone)).toEqual(Array(6).fill(null));
  });
  it("writes one number one way", () => {
    expect(["0912345678", "0912 345 678", "0912.345.678", "+84 912 345 678", "84912345678", "0084912345678", "+84 (0)912-345-678"].map(cleanPhone)).toEqual(Array(7).fill("0912345678"));
    expect(cleanPhone("028 3822 1234")).toBe("02838221234");
    expect(["", "0912", "09123456789", "0112345678", "415 555 2671", "abc", { $ne: "" }].map(cleanPhone)).toEqual(Array(7).fill(null));
  });
});

/** Writes bookings, so only ever against a throwaway database on this computer */
const local = /^mongodb:\/\/(127\.0\.0\.1|localhost)[:/]/.test(process.env.DATABASE_URL ?? "");

describe.skipIf(!local)("forms sent by the public", () => {
  let payload: Payload;
  let branch: string;
  let closed: string;
  const day = new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10);
  const at = (time: string) => new Date(`${day}T${time}:00+07:00`).toISOString();
  const tail = String(Date.now()).slice(-7);

  beforeAll(async () => {
    const { getPayload } = await import("payload");
    payload = await getPayload({ config: (await import("@/payload.config")).default });
    const make = async (name: string, status: string) =>
      String((await payload.db.create({ collection: "tenants", data: { name, domain: `${name}-${tail}`, status, openingHours: "10:00–22:00" } })).id);
    branch = await make("red", "open");
    closed = await make("shut", "temporarily-closed");
  }, 60_000);

  // No one signed in, access rules on: exactly what the website can do
  const book = (over: Record<string, unknown> = {}) =>
    payload.create({
      collection: "reservations",
      data: { guestName: "An", guestPhone: `091${tail}`, reservationDateTime: at("18:00"), numberOfGuests: 2, branch, status: "Pending", ...over } as never,
      overrideAccess: false,
      depth: 0,
    });
  const customers = () => payload.count({ collection: "customers", where: { customerPhone: { contains: tail } } }).then((r) => r.totalDocs);

  it("keeps customers closed", async () => {
    await expect(payload.find({ collection: "customers", overrideAccess: false })).rejects.toThrow();
    await expect(payload.create({ collection: "customers", data: { customerName: "X", customerPhone: "1" }, overrideAccess: false })).rejects.toThrow();
  });

  it("refuses every wrong field and leaves nothing behind", async () => {
    const before = await customers();
    const wrong: [Record<string, unknown>, RegExp][] = [
      [{ guestName: "" }, /your name/],
      [{ guestName: undefined, guestPhone: undefined, customer: "a".repeat(24) }, /your name/],
      [{ guestPhone: "0912" }, /valid phone/],
      [{ branch: "b".repeat(24) }, /choose a branch/],
      [{ branch: closed }, /not taking bookings now/],
      [{ reservationDateTime: "soon" }, /a day and a time/],
      [{ reservationDateTime: new Date(Date.now() - 60_000).toISOString() }, /has passed/],
      [{ reservationDateTime: new Date(Date.now() + 400 * 86_400_000).toISOString() }, /too far ahead/],
      [{ reservationDateTime: at("03:40") }, /outside our booking hours/],
      [{ numberOfGuests: 0 }, /guests/],
      [{ numberOfGuests: 2.5 }, /guests/],
      [{ numberOfGuests: 500 }, /guests/],
      [{ specialRequests: "x".repeat(1001) }, /too long/],
    ];
    for (const [over, why] of wrong) await expect(book(over), JSON.stringify(over).slice(0, 80)).rejects.toThrow(why);
    expect(await customers()).toBe(before);
  });

  it("books, always as Pending, one customer per number, once per time", async () => {
    const before = await customers();
    const first = await book({ status: "Confirmed" });
    expect(first.status).toBe("Pending");
    expect(first.guestPhone).toBeUndefined();
    await expect(book({ guestPhone: `+84 91${tail}` })).rejects.toThrow(/already have a booking/);
    const second = await book({ guestPhone: `+84 91${tail}`, guestName: "Bình", reservationDateTime: at("20:00") });
    expect(second.customer).toBe(first.customer);
    expect(second.guestName).toBe("Bình");
    expect(await customers()).toBe(before + 1);
    const customer = await payload.findByID({ collection: "customers", id: first.customer as string });
    expect(customer).toMatchObject({ customerName: "An", customerPhone: `091${tail}` });
  });

  it("checks notes and personal data requests too", async () => {
    const note = (over: object) =>
      payload.create({ collection: "contact-messages", data: { guestName: "Vy", guestPhone: `091${tail}`, message: "Hi", branch, status: "Pending", ...over } as never, overrideAccess: false, depth: 0 });
    expect((await note({})).customer).toBeTruthy();
    await expect(note({ guestPhone: "1" })).rejects.toThrow(/valid phone/);
    await expect(note({ message: "x".repeat(2001) })).rejects.toThrow(/too long/);
    const ask = (over: object) =>
      payload.create({ collection: "data-requests", data: { name: "Vy", phone: "+1 415 555 2671", requestType: "access", branch, status: "done", ...over } as never, overrideAccess: false, depth: 0 }).then((d) => d.status);
    expect(await ask({})).toBe("new");
    await expect(ask({ phone: "--------" })).rejects.toThrow(/valid phone/);
    await expect(ask({ name: "1" })).rejects.toThrow(/your name/);
  });
});
