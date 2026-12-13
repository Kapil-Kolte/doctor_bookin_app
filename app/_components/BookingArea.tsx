"use client";

import { useActionState, useState } from "react";
import { bookSlot, type BookingState } from "../actions";
import SlotGrid from "./SlotGrid";
import BookingForm from "./BookingForm";

const initialState: BookingState = { status: "idle" };

export default function BookingArea({ freeSlots }: { freeSlots: string[] }) {
  const [state, formAction] = useActionState(bookSlot, initialState);
  const [selected, setSelected] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");

  if (state.status === "success") {
    return (
      <section
        role="status"
        className="mt-4 rounded-2xl bg-teal-50 p-5 ring-1 ring-teal-200"
      >
        <h2 className="text-xl font-bold text-teal-900">You&apos;re booked</h2>
        <p className="mt-3 text-lg">{state.name}</p>
        <p className="text-lg">{state.dateLabel}</p>
        <p className="text-2xl font-bold">{state.timeLabel}</p>
        <p className="mt-3 text-slate-700">Please arrive 5 minutes early.</p>
        <button
          type="button"
          // Full reload clears the action state and fetches fresh slots.
          onClick={() => window.location.reload()}
          className="mt-5 min-h-14 w-full rounded-xl border-2 border-teal-700 text-lg font-bold text-teal-800"
        >
          Book another appointment
        </button>
      </section>
    );
  }

  // If the slot was taken meanwhile, the refreshed list no longer contains it.
  const current = selected && freeSlots.includes(selected) ? selected : null;

  return (
    <>
      {state.status === "error" && (
        <p role="alert" className="mt-4 rounded-xl bg-red-50 p-4 text-lg text-red-900">
          {state.message}
        </p>
      )}
      <SlotGrid slots={freeSlots} selected={current} onSelect={setSelected} />
      {current && (
        <BookingForm
          slot={current}
          name={name}
          phone={phone}
          onNameChange={setName}
          onPhoneChange={setPhone}
          action={formAction}
        />
      )}
    </>
  );
}
