import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Payload } from "payload";
import type { User } from "@/payload-types";

const telegram = vi.hoisted(() => vi.fn(async () => "sent"));
vi.mock("@/utilities/telegram", () => ({ sendTelegramMessage: telegram }));

/** Writes orders, so only ever against a throwaway database on this computer */
const local = /^mongodb:\/\/(127\.0\.0\.1|localhost)[:/]/.test(process.env.DATABASE_URL ?? "");

describe.skipIf(!local)("Bonne Saison orders while the shop is closed and open", () => {
  let payload: Payload;
  let product: string;
  let staff: User;
  const tail = String(Date.now()).slice(-7);

  beforeAll(async () => {
    const { getPayload } = await import("payload");
    payload = await getPayload({ config: (await import("@/payload.config")).default });
    product = String((await payload.db.create({ collection: "recolte-products", data: { name: "Mứt dâu", slug: `mut-dau-${tail}`, price: 100000, published: true, stock: "in" } })).id);
    const user = await payload.db.create({ collection: "users", data: { email: `staff-${tail}@example.com`, roles: ["user"] } });
    staff = { ...user, collection: "users" } as unknown as User;
  }, 60_000);
  beforeEach(() => telegram.mockClear());

  const setOpen = (shopOpen: boolean) => payload.updateGlobal({ slug: "recolte-site", data: { shopOpen }, overrideAccess: true });
  const count = () => payload.count({ collection: "recolte-orders" }).then((r) => r.totalDocs);
  // Access rules on, as for a direct POST to /api/recolte-orders; no user unless one is given
  const order = (over: Record<string, unknown> = {}, user?: User) =>
    payload.create({
      collection: "recolte-orders",
      data: { customerName: "An", phone: `091${tail}`, address: "1 Lê Lợi", items: [{ product, quantity: 2 }], ...over } as never,
      overrideAccess: false,
      user,
      depth: 0,
    });

  const refused = async () => {
    const before = await count();
    await expect(order()).rejects.toMatchObject({ status: 403, message: "Cửa hàng chưa mở đặt hàng." });
    await expect(order({ lang: "en" })).rejects.toMatchObject({ status: 403, message: "The shop is not taking orders yet." });
    await expect(order({ customerName: "", items: [] })).rejects.toMatchObject({ status: 403 });
    expect(await count()).toBe(before);
    expect(telegram).not.toHaveBeenCalled();
  };

  it("is closed until someone opens it, and refuses the public", async () => {
    expect((await payload.findGlobal({ slug: "recolte-site", overrideAccess: false })).shopOpen).toBeFalsy();
    await refused();
  });

  it("still lets staff add an order while closed", async () => {
    await setOpen(false);
    const saved = await order({}, staff);
    expect(saved).toMatchObject({ customerName: "An", subtotal: 200000 });
    expect(telegram).toHaveBeenCalledTimes(1);
  });

  it("takes public orders once open, and refuses them again when closed", async () => {
    await setOpen(true);
    const before = await count();
    const saved = await order();
    expect(saved).toMatchObject({ status: "new", subtotal: 200000 });
    expect(await count()).toBe(before + 1);
    expect(telegram).toHaveBeenCalledTimes(1);
    telegram.mockClear();
    await setOpen(false);
    await refused();
  });

  it("only lets Bonne Saison staff turn the switch", async () => {
    await expect(payload.updateGlobal({ slug: "recolte-site", data: { shopOpen: true }, overrideAccess: false })).rejects.toThrow();
    await expect(payload.updateGlobal({ slug: "recolte-site", data: { shopOpen: true }, overrideAccess: false, user: staff })).rejects.toThrow();
    expect((await payload.findGlobal({ slug: "recolte-site" })).shopOpen).toBe(false);
  });
});
