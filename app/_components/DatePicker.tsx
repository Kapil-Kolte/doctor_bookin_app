"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

type Props = { date: string; min: string; max: string };

export default function DatePicker({ date, min, max }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <label className="mt-6 block">
      <span className="block text-lg font-semibold">Choose a date</span>
      <input
        type="date"
        value={date}
        min={min}
        max={max}
        onChange={(e) => {
          const next = e.target.value;
          if (next) startTransition(() => router.push(`/?date=${next}`, { scroll: false }));
        }}
        className="mt-2 block min-h-14 w-full rounded-xl border-2 border-slate-300 bg-white px-4 text-lg focus:border-teal-700 focus:outline-none"
      />
      {pending && <span className="mt-2 block text-slate-600">Loading slots…</span>}
    </label>
  );
}
