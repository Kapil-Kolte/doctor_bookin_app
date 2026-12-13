import { describe, expect, it } from "vitest";
import {
  bookableRange,
  clinicToday,
  freeSlots,
  isDateBookable,
  isOnSlotGrid,
  isSunday,
  isValidDateString,
  slotsForDate,
} from "./slots";

// 2026-12-14 is a Monday; 2026-12-13 is a Sunday.
const MONDAY = "2026-12-14";
const SUNDAY = "2026-12-13";
const LONG_AGO = new Date("2020-01-01T00:00:00Z");

describe("slotsForDate", () => {
  it("has 32 fifteen-minute slots from 09:00 to 16:45 IST", () => {
    const slots = slotsForDate(MONDAY);
    expect(slots).toHaveLength(32);
    // 09:00 IST = 03:30 UTC, 16:45 IST = 11:15 UTC
    expect(slots[0]).toBe("2026-12-14T03:30:00.000Z");
    expect(slots[31]).toBe("2026-12-14T11:15:00.000Z");
  });
});

describe("freeSlots", () => {
  it("returns nothing on a Sunday", () => {
    expect(isSunday(SUNDAY)).toBe(true);
    expect(freeSlots(SUNDAY, [], LONG_AGO)).toEqual([]);
  });

  it("removes booked slots, matching Postgres's timestamp format", () => {
    const free = freeSlots(MONDAY, ["2026-12-14T03:30:00+00:00"], LONG_AGO);
    expect(free).toHaveLength(31);
    expect(free).not.toContain("2026-12-14T03:30:00.000Z");
  });

  it("hides slots that have already started today", () => {
    // 10:05 IST: 09:00..10:00 are past (5 slots), 10:15 is first free.
    const now = new Date("2026-12-14T04:35:00Z");
    const free = freeSlots(MONDAY, [], now);
    expect(free).toHaveLength(27);
    expect(free[0]).toBe("2026-12-14T04:45:00.000Z");
  });
});

describe("dates", () => {
  it("uses the IST date, not the UTC date, just after midnight IST", () => {
    // 00:10 IST on the 14th is still the 13th in UTC.
    expect(clinicToday(new Date("2026-12-13T18:40:00Z"))).toBe("2026-12-14");
  });

  it("allows today through 30 days ahead", () => {
    const now = new Date("2026-12-14T04:00:00Z");
    expect(bookableRange(now)).toEqual({ min: "2026-12-14", max: "2027-01-13" });
    expect(isDateBookable("2026-12-13", now)).toBe(false);
    expect(isDateBookable("2027-01-13", now)).toBe(true);
    expect(isDateBookable("2027-01-14", now)).toBe(false);
  });

  it("rejects malformed dates", () => {
    expect(isValidDateString("2026-02-30")).toBe(false);
    expect(isValidDateString("14-12-2026")).toBe(false);
    expect(isValidDateString(MONDAY)).toBe(true);
  });
});

describe("isOnSlotGrid", () => {
  it("accepts real slot starts and rejects others", () => {
    expect(isOnSlotGrid("2026-12-14T03:30:00.000Z")).toBe(true); // 09:00 IST
    expect(isOnSlotGrid("2026-12-14T03:40:00.000Z")).toBe(false); // 09:10 IST
    expect(isOnSlotGrid("2026-12-14T11:30:00.000Z")).toBe(false); // 17:00 IST
    expect(isOnSlotGrid("not a date")).toBe(false);
  });
});
