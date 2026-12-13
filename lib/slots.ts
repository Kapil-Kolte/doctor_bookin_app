// Pure slot logic, no I/O. All clinic times are Asia/Kolkata.
// India has no daylight saving, so a fixed +05:30 offset is exact.

export const CLINIC_TIME_ZONE = "Asia/Kolkata";
const CLINIC_OFFSET = "+05:30";
const CLINIC_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;

export const OPEN_MINUTE = 9 * 60; // 09:00
export const CLOSE_MINUTE = 17 * 60; // 17:00 (last slot starts 16:45)
export const SLOT_MINUTES = 15;
export const MAX_DAYS_AHEAD = 30;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** True for a real calendar date written as YYYY-MM-DD. */
export function isValidDateString(value: string): boolean {
  if (!DATE_RE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** Today's date at the clinic, as YYYY-MM-DD. */
export function clinicToday(now: Date = new Date()): string {
  return new Date(now.getTime() + CLINIC_OFFSET_MS).toISOString().slice(0, 10);
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function isSunday(date: string): boolean {
  return new Date(`${date}T00:00:00Z`).getUTCDay() === 0;
}

/** Bookable window: today through today + MAX_DAYS_AHEAD. */
export function bookableRange(now: Date = new Date()): { min: string; max: string } {
  const min = clinicToday(now);
  return { min, max: addDays(min, MAX_DAYS_AHEAD) };
}

export function isDateBookable(date: string, now: Date = new Date()): boolean {
  if (!isValidDateString(date)) return false;
  const { min, max } = bookableRange(now);
  return date >= min && date <= max;
}

/** Every slot start for a date (ignores Sundays and the clock), as UTC ISO strings. */
export function slotsForDate(date: string): string[] {
  const midnight = Date.parse(`${date}T00:00:00${CLINIC_OFFSET}`);
  const slots: string[] = [];
  for (let m = OPEN_MINUTE; m < CLOSE_MINUTE; m += SLOT_MINUTES) {
    slots.push(new Date(midnight + m * 60_000).toISOString());
  }
  return slots;
}

/** Slots a patient can still pick: not Sunday, not past, not taken. */
export function freeSlots(date: string, booked: string[], now: Date = new Date()): string[] {
  if (isSunday(date)) return [];
  const taken = new Set(booked.map((b) => new Date(b).getTime()));
  return slotsForDate(date).filter((iso) => {
    const t = new Date(iso).getTime();
    return t > now.getTime() && !taken.has(t);
  });
}

/** The clinic-local date (YYYY-MM-DD) a slot instant falls on. */
export function clinicDateOf(iso: string): string {
  return clinicToday(new Date(iso));
}

/** True if the instant is exactly one of the slot starts for its clinic day. */
export function isOnSlotGrid(iso: string): boolean {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return false;
  return slotsForDate(clinicDateOf(iso)).some((s) => new Date(s).getTime() === t);
}

const timeFormat = new Intl.DateTimeFormat("en-IN", {
  timeZone: CLINIC_TIME_ZONE,
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

const dateFormat = new Intl.DateTimeFormat("en-IN", {
  timeZone: CLINIC_TIME_ZONE,
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});

/** "9:15 am" */
export function formatSlotTime(iso: string): string {
  return timeFormat.format(new Date(iso));
}

/** "Monday, 14 December 2026" */
export function formatClinicDate(date: string): string {
  return dateFormat.format(new Date(`${date}T12:00:00${CLINIC_OFFSET}`));
}
