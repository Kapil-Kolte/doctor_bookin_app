"use client";

import { useState, useTransition } from "react";
import { formatSlotTime } from "@/lib/slots";
import { isSlotOver, STATUS_LABEL, type QueueRow, type Status } from "@/lib/queue";
import { setStatus } from "../actions";

type Props = { rows: QueueRow[]; nowIso: string; currentSlot: string | null };

const BADGE: Record<Status, string> = {
  booked: "bg-slate-100 text-slate-800",
  arrived: "bg-blue-100 text-blue-900",
  done: "bg-green-100 text-green-900",
  no_show: "bg-red-100 text-red-900",
};

const ACTIONS: Status[] = ["arrived", "done", "no_show"];

export default function QueueList({ rows, nowIso, currentSlot }: Props) {
  const now = new Date(nowIso);
  return (
    <ol className="mt-4 space-y-3">
      {rows.map((row) => {
        const isNow = currentSlot !== null && sameInstant(row.slot_start, currentSlot);
        const faded = row.status === "booked" && !isNow && isSlotOver(row.slot_start, now);
        return <QueueCard key={row.id} row={row} isNow={isNow} faded={faded} />;
      })}
    </ol>
  );
}

function QueueCard({ row, isNow, faded }: { row: QueueRow; isNow: boolean; faded: boolean }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const update = (status: Status) =>
    startTransition(async () => {
      setError(null);
      const result = await setStatus(row.id, status);
      if (result.error) setError(result.error);
    });

  return (
    <li
      className={
        "rounded-2xl bg-white p-4 ring-1 " +
        (isNow ? "ring-4 ring-teal-600" : "ring-slate-200") +
        (faded ? " opacity-60" : "")
      }
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-2xl font-bold">
            {formatSlotTime(row.slot_start)}
            {isNow && (
              <span className="ml-2 rounded-full bg-teal-700 px-2 py-0.5 align-middle text-sm font-bold text-white">
                NOW
              </span>
            )}
          </p>
          <p className="mt-1 text-lg font-semibold">{row.patient_name}</p>
          <a href={`tel:+91${row.phone}`} className="text-lg text-teal-800 underline">
            {row.phone.replace(/(\d{5})(\d{5})/, "$1 $2")}
          </a>
        </div>
        <span className={"shrink-0 rounded-full px-3 py-1 font-semibold " + BADGE[row.status]}>
          {STATUS_LABEL[row.status]}
        </span>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2">
        {ACTIONS.map((s) => {
          const active = row.status === s;
          return (
            <button
              key={s}
              type="button"
              disabled={pending || active}
              aria-pressed={active}
              onClick={() => update(s)}
              className={
                "min-h-12 rounded-xl border-2 font-semibold " +
                (active
                  ? "border-slate-800 bg-slate-800 text-white"
                  : "border-slate-300 bg-white text-slate-900 active:bg-slate-100 disabled:opacity-50")
              }
            >
              {STATUS_LABEL[s]}
            </button>
          );
        })}
      </div>

      {error && (
        <p role="alert" className="mt-3 text-red-800">
          {error}
        </p>
      )}
    </li>
  );
}

function sameInstant(a: string, b: string): boolean {
  return new Date(a).getTime() === new Date(b).getTime();
}
