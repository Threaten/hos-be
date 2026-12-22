import { describe, expect, it } from "vitest";
import { fits, fullRanges, mergeBookings, readSheet, tablesFor, toMinutes } from "../../src/collections/Reservations/tables";

const rules = { tables: 10, turn: 120, seats: 4 };
const at = (time: string, n = 1, guests = 2) => Array.from({ length: n }, () => ({ start: toMinutes(time)!, guests }));

describe("free tables", () => {
  it("keeps a table for the whole visit, before and after a full time", () => {
    const parties = at("19:00", 10);
    const ok = (t: string) => fits(parties, toMinutes(t)!, 2, rules);
    expect([ok("17:00"), ok("17:05"), ok("19:00"), ok("20:55"), ok("21:00")]).toEqual([true, false, false, false, true]);
    expect(fullRanges((m) => !fits(parties, m, 2, rules))).toEqual([[17 * 60 + 5, 20 * 60 + 55]]);
  });

  it("does not add up parties that never sit at the same time", () => {
    expect(fits([...at("18:00", 9), ...at("20:00", 9)], toMinutes("19:00")!, 2, rules)).toBe(true);
  });

  it("gives a big party more than one table", () => {
    const parties = at("19:00", 9);
    expect(fits(parties, toMinutes("19:00")!, 4, rules)).toBe(true);
    expect(fits(parties, toMinutes("19:00")!, 5, rules)).toBe(false);
  });
});

describe("tables of two sizes", () => {
  // Red Bistro: 4 tables of 6 and 6 tables of 5
  const red = { tables: 10, turn: 120, seats: 5, large: 4, largeSeats: 6 };
  const seven = toMinutes("19:00")!;

  it("gives each party the fewest tables", () => {
    expect([5, 6, 7, 10, 11, 12, 13].map((g) => Object.values(tablesFor(g, red)))).toEqual([
      [1, 0], [1, 1], [2, 0], [2, 0], [2, 1], [2, 2], [3, 0],
    ]);
  });

  it("stops at four parties of 6 on one table each, while smaller parties still fit", () => {
    const sixes = at("19:00", 4, 6);
    expect(fits(sixes, seven, 6, red)).toBe(false);
    expect(fits(sixes, seven, 5, red)).toBe(true);
    expect(fits([...sixes, ...at("19:00", 6)], seven, 2, red)).toBe(false);
  });

  it("lets a party of 6 take the last table when a large one can be kept free", () => {
    expect(fits(at("19:00", 9), seven, 6, red)).toBe(true);
  });
});

describe("the booking sheet", () => {
  const csv = [
    "20/7,GIỜ,TÊN BOOKING,Pax,VỊ TRÍ,CỌC,NOTE,Cột 1",
    "24/12/2026,19:00,Huy,2,,,,Red",
    '24/12/2026,19:30,Lan,4-5,,,"khách hủy, báo lại",red',
    "24/12/2026,20:00,Mai,2,,,,Blue",
    ",19:00,Tú,2,,,,Red",
  ].join("\r\n");
  const rows = readSheet(csv, "Red");

  it("reads the branch's rows and tells the name Huy from a cancelled booking", () => {
    expect(rows.map((r) => [r.name, r.day, r.start, r.guests, r.cancelled])).toEqual([
      ["Huy", "2026-12-24", 1140, 2, false],
      ["Lan", "2026-12-24", 1170, 5, true],
    ]);
  });

  const web = (id: string, name: string, time: string) => ({ id, name, day: "2026-12-24", start: toMinutes(time)!, guests: 2 });

  it("counts a website booking copied into the sheet once", () => {
    expect(mergeBookings([web("1", "Nguyễn Quốc Huy", "19:15")], rows)).toHaveLength(1);
  });

  it("frees the table when the copied booking is cancelled in the sheet", () => {
    expect(mergeBookings([web("1", "Trần Thị Lan", "19:30")], rows)).toHaveLength(1);
  });

  it("counts both when the names differ", () => {
    expect(mergeBookings([web("1", "Phạm Minh Anh", "19:00")], rows)).toHaveLength(2);
  });
});
