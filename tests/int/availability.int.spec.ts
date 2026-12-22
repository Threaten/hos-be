import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { availabilityEndpoint } from "../../src/collections/Reservations/availability";

const day = "2027-01-20";
const branch = "a".repeat(24);
const sheet = (n: number) => ["d,t,name,pax,,,,outlet", ...Array.from({ length: n }, () => "20/01/2027,19:00,Lan,2,,,,Red")].join("\n");

const req = {
  url: `http://x/api/reservations/availability?branch=${branch}&from=${day}&days=1&guests=2`,
  payload: {
    findByID: async () => ({
      tableBooking: { tables: 2, turnMinutes: 100, seatsPerTable: 5, sheetOutlet: "Red", sheetUrl: "https://docs.google.com/spreadsheets/d/abcdefghijklmnopqrstuvwxyz/edit#gid=0" },
    }),
    find: async () => ({ docs: [] }),
    logger: { error: vi.fn() },
  },
};
const isFull = async () => {
  const res = await availabilityEndpoint.handler(req as never);
  return Boolean((await res.json()).days[day]);
};

describe("reading the booking sheet", () => {
  let rows = 2;
  let ok = true;
  const google = vi.fn(async () => (ok ? new Response(sheet(rows), { headers: { "content-type": "text/csv" } }) : new Response("", { status: 429 })));
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-22T10:00:00Z") });
    vi.stubGlobal("fetch", google);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  const later = (ms: number) => vi.setSystemTime(Date.now() + ms);
  const settle = () => new Promise((r) => setTimeout(r, 20));

  it("follows changes within seconds, asks Google once per 5 seconds, and keeps the last copy when it refuses", async () => {
    expect(await isFull()).toBe(true);
    later(4000);
    await isFull();
    expect(google).toHaveBeenCalledTimes(1);

    rows = 1; // a guest cancelled
    later(2000);
    await Promise.all([isFull(), isFull(), isFull()]);
    await settle();
    expect(google).toHaveBeenCalledTimes(2);
    expect(await isFull()).toBe(false);

    rows = 2;
    later(10 * 60_000); // nobody looked for a while: the first answer is already right
    expect(await isFull()).toBe(true);

    ok = false;
    later(6000);
    await isFull();
    await settle();
    later(6000);
    expect(await isFull()).toBe(true);
    expect(google).toHaveBeenCalledTimes(4); // refused once, then left alone for 30 seconds
  });
});
