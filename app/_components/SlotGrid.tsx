"use client";

import { formatSlotTime } from "@/lib/slots";

type Props = {
  slots: string[];
  selected: string | null;
  onSelect: (slot: string) => void;
};

export default function SlotGrid({ slots, selected, onSelect }: Props) {
  if (slots.length === 0) {
    return (
      <p className="mt-4 rounded-xl bg-amber-50 p-4 text-amber-900">
        No free slots left on this day. Please pick another date.
      </p>
    );
  }

  return (
    <fieldset className="mt-4">
      <legend className="text-slate-600">Tap a free time</legend>
      <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {slots.map((slot) => {
          const isSelected = slot === selected;
          return (
            <button
              key={slot}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onSelect(slot)}
              className={
                "min-h-14 rounded-xl border-2 text-lg font-semibold transition-colors " +
                (isSelected
                  ? "border-teal-800 bg-teal-700 text-white"
                  : "border-slate-300 bg-white text-slate-900 active:bg-slate-100")
              }
            >
              {formatSlotTime(slot)}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
