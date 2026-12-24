import { describe, expect, it, vi } from "vitest";
import { refuseOutsideHours, withinHours } from "../../src/collections/Reservations/hours";

// Red Bistro
const red = { openingHours: "15:30–22:00", weekendHours: "16:00–23:00" };
const ok = (when: string, branch: Parameters<typeof withinHours>[0] = red) => withinHours(branch, `${when}:00+07:00`);

describe("booking hours", () => {
  it("runs from opening to an hour before closing, with weekend hours on Saturday and Sunday", () => {
    // Thursday 24 December 2026
    expect(["15:25", "15:30", "21:00", "21:05"].map((t) => ok(`2026-12-24T${t}`))).toEqual([false, true, true, false]);
    // Saturday 26 December 2026
    expect(["15:30", "16:00", "22:00", "22:05"].map((t) => ok(`2026-12-26T${t}`))).toEqual([false, true, true, false]);
  });

  it("refuses 03:40 in the morning", () => {
    expect(withinHours(red, "2026-12-24T20:40:00.000Z")).toBe(false);
  });

  it("refuses nothing when the hours can't be read", () => {
    expect(ok("2026-12-24T03:40", { openingHours: "" })).toBe(true);
  });

  it("stops the website, not staff", async () => {
    const data = { branch: "b", reservationDateTime: "2026-12-24T20:40:00.000Z" };
    const run = (user: unknown) =>
      refuseOutsideHours({ data, operation: "create", req: { user, payload: { findByID: vi.fn(async () => red) } } } as never);
    await expect(run(null)).rejects.toThrow("outside our booking hours");
    await expect(run({ id: "staff" })).resolves.toBe(data);
  });
});
