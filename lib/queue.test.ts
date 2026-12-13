import { describe, expect, it } from "vitest";
import { currentSlotStart, isSlotOver, isStatus, queueCounts } from "./queue";

// 2026-12-14 is a Monday. IST = UTC + 5:30.
describe("currentSlotStart", () => {
  it("is 10:00 IST at 10:07 IST", () => {
    expect(currentSlotStart(new Date("2026-12-14T04:37:00Z"))).toBe("2026-12-14T04:30:00.000Z");
  });

  it("includes the slot's first instant and excludes its end", () => {
    expect(currentSlotStart(new Date("2026-12-14T04:30:00Z"))).toBe("2026-12-14T04:30:00.000Z");
    expect(currentSlotStart(new Date("2026-12-14T04:45:00Z"))).toBe("2026-12-14T04:45:00.000Z");
  });

  it("is null before 09:00, from 17:00, and on Sundays", () => {
    expect(currentSlotStart(new Date("2026-12-14T03:29:00Z"))).toBeNull(); // 08:59
    expect(currentSlotStart(new Date("2026-12-14T11:30:00Z"))).toBeNull(); // 17:00
    expect(currentSlotStart(new Date("2026-12-13T05:00:00Z"))).toBeNull(); // Sunday 10:30
  });
});

describe("isSlotOver", () => {
  it("is true only once the 15 minutes have passed", () => {
    expect(isSlotOver("2026-12-14T04:30:00.000Z", new Date("2026-12-14T04:44:59Z"))).toBe(false);
    expect(isSlotOver("2026-12-14T04:30:00.000Z", new Date("2026-12-14T04:45:00Z"))).toBe(true);
  });
});

describe("queueCounts", () => {
  it("counts booked and arrived as waiting", () => {
    const rows = [
      { status: "booked" as const },
      { status: "arrived" as const },
      { status: "done" as const },
      { status: "no_show" as const },
      { status: "done" as const },
    ];
    expect(queueCounts(rows)).toEqual({ waiting: 2, done: 2, noShow: 1, total: 5 });
  });
});

describe("isStatus", () => {
  it("accepts only the four statuses", () => {
    expect(isStatus("arrived")).toBe(true);
    expect(isStatus("cancelled")).toBe(false);
    expect(isStatus(undefined)).toBe(false);
  });
});
