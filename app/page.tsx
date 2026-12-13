import { supabaseServer } from "@/lib/supabase/server";
import {
  bookableRange,
  formatClinicDate,
  freeSlots,
  isDateBookable,
  isSunday,
} from "@/lib/slots";
import DatePicker from "./_components/DatePicker";
import BookingArea from "./_components/BookingArea";

type Props = { searchParams: Promise<{ date?: string }> };

export default async function Home({ searchParams }: Props) {
  const { date: requested } = await searchParams;
  const { min, max } = bookableRange();
  const date = requested && isDateBookable(requested) ? requested : min;

  let slots: string[] = [];
  let loadError = false;
  if (!isSunday(date)) {
    const { data, error } = await supabaseServer().rpc("get_booked_slots", { day: date });
    if (error) {
      console.error("get_booked_slots failed", error.code, error.message);
      loadError = true;
    } else {
      const booked = (data as { slot_start: string }[]).map((r) => r.slot_start);
      slots = freeSlots(date, booked);
    }
  }

  return (
    <main className="mx-auto w-full max-w-md px-4 py-6">
      <h1 className="text-2xl font-bold">Book an appointment</h1>
      <p className="mt-1 text-slate-600">15-minute visits, Monday to Saturday, 9 am to 5 pm.</p>

      <DatePicker date={date} min={min} max={max} />

      <h2 className="mt-6 text-lg font-semibold">{formatClinicDate(date)}</h2>

      {isSunday(date) ? (
        <Notice>The clinic is closed on Sundays. Please pick another date.</Notice>
      ) : loadError ? (
        <Notice>We couldn&apos;t load the slots. Please refresh the page.</Notice>
      ) : (
        <BookingArea key={date} freeSlots={slots} />
      )}
    </main>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return <p className="mt-4 rounded-xl bg-amber-50 p-4 text-amber-900">{children}</p>;
}
