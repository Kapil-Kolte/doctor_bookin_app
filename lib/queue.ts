import { clinicToday, isSunday, slotsForDate, SLOT_MINUTES } from "./slots";

export const STATUSES = ["booked", "arrived", "done", "no_show"] as const;
export type Status = (typeof STATUSES)[number];

export const STATUS_LABEL: Record<Status, string> = {
  booked: "Booked",
  arrived: "Arrived",
  done: "Done",
  no_show: "No-show",
};

export type QueueRow = {
  id: string;
  slot_start: string;
  patient_name: string;
  phone: string;
  status: Status;
};

export function isStatus(value: unknown): value is Status {
  return typeof value === "string" && (STATUSES as readonly string[]).includes(value);
}

/** Start of the slot the clinic is in right now (UTC ISO), or null outside hours. */
export function currentSlotStart(now: Date = new Date()): string | null {
  const today = clinicToday(now);
  if (isSunday(today)) return null;
  const t = now.getTime();
  return (
    slotsForDate(today).find((s) => {
      const start = new Date(s).getTime();
      return t >= start && t < start + SLOT_MINUTES * 60_000;
    }) ?? null
  );
}

/** True if the slot has fully ended. */
export function isSlotOver(slotStart: string, now: Date = new Date()): boolean {
  return new Date(slotStart).getTime() + SLOT_MINUTES * 60_000 <= now.getTime();
}

export function queueCounts(rows: Pick<QueueRow, "status">[]) {
  const counts = { waiting: 0, done: 0, noShow: 0, total: rows.length };
  for (const r of rows) {
    if (r.status === "done") counts.done++;
    else if (r.status === "no_show") counts.noShow++;
    else counts.waiting++;
  }
  return counts;
}
