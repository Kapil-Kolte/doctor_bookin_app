"use client";

import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { formatSlotTime } from "@/lib/slots";

const REFRESH_MS = 30_000;

export default function AutoRefresh({ loadedAt }: { loadedAt: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    const id = setInterval(() => startTransition(() => router.refresh()), REFRESH_MS);
    return () => clearInterval(id);
  }, [router]);

  return (
    <div className="mt-4 flex items-center justify-between gap-4">
      <p className="text-slate-600">
        {pending ? "Updating…" : `Updated ${formatSlotTime(loadedAt)}`}
      </p>
      <button
        type="button"
        onClick={() => startTransition(() => router.refresh())}
        disabled={pending}
        className="min-h-12 rounded-xl border-2 border-teal-700 px-5 font-semibold text-teal-800 disabled:opacity-50"
      >
        Refresh
      </button>
    </div>
  );
}
