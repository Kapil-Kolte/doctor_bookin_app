import { supabaseForUser } from "@/lib/supabase/server";
import { clinicToday, formatClinicDate, isSunday } from "@/lib/slots";
import { currentSlotStart, queueCounts, type QueueRow } from "@/lib/queue";
import { signOut } from "./actions";
import QueueList from "./_components/QueueList";
import AutoRefresh from "./_components/AutoRefresh";

export const dynamic = "force-dynamic";

export default async function StaffQueuePage() {
  const supabase = await supabaseForUser();
  const { data, error } = await supabase.rpc("get_today_queue");

  const now = new Date();
  const today = clinicToday(now);

  if (error) {
    const notStaff = error.code === "42501";
    if (!notStaff) console.error("get_today_queue failed", error.code, error.message);
    return (
      <Shell>
        <p role="alert" className="mt-6 rounded-xl bg-red-50 p-4 text-lg text-red-900">
          {notStaff
            ? "This account isn't set up as staff. Ask the clinic admin to add you."
            : "We couldn't load the queue. Please refresh the page."}
        </p>
      </Shell>
    );
  }

  const rows = (data ?? []) as QueueRow[];
  const counts = queueCounts(rows);

  return (
    <Shell>
      <h2 className="mt-4 text-lg font-semibold">{formatClinicDate(today)}</h2>

      <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
        <Count label="Waiting" value={counts.waiting} />
        <Count label="Done" value={counts.done} />
        <Count label="No-show" value={counts.noShow} />
      </dl>

      <AutoRefresh loadedAt={now.toISOString()} />

      {rows.length === 0 ? (
        <p className="mt-6 rounded-xl bg-amber-50 p-4 text-lg text-amber-900">
          {isSunday(today) ? "The clinic is closed today (Sunday)." : "No appointments today yet."}
        </p>
      ) : (
        <QueueList rows={rows} nowIso={now.toISOString()} currentSlot={currentSlotStart(now)} />
      )}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-md px-4 py-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">Today&apos;s queue</h1>
        <form action={signOut}>
          <button
            type="submit"
            className="min-h-12 rounded-xl border-2 border-slate-300 bg-white px-4 font-semibold"
          >
            Sign out
          </button>
        </form>
      </div>
      {children}
    </main>
  );
}

function Count({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl bg-white p-3 ring-1 ring-slate-200">
      <dt className="text-slate-600">{label}</dt>
      <dd className="text-2xl font-bold">{value}</dd>
    </div>
  );
}
