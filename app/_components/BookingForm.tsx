"use client";

import { useFormStatus } from "react-dom";
import { formatSlotTime } from "@/lib/slots";

type Props = {
  slot: string;
  name: string;
  phone: string;
  onNameChange: (v: string) => void;
  onPhoneChange: (v: string) => void;
  action: (formData: FormData) => void;
};

const inputClass =
  "mt-2 block min-h-14 w-full rounded-xl border-2 border-slate-300 bg-white px-4 text-lg focus:border-teal-700 focus:outline-none";

export default function BookingForm({ slot, name, phone, onNameChange, onPhoneChange, action }: Props) {
  return (
    <form action={action} className="mt-6 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
      <p className="text-lg">
        Booking <strong>{formatSlotTime(slot)}</strong>
      </p>
      <input type="hidden" name="slot" value={slot} />

      <label className="mt-4 block">
        <span className="font-semibold">Your name</span>
        <input
          name="name"
          required
          minLength={2}
          maxLength={100}
          autoComplete="name"
          value={name}
          onChange={(e) => onNameChange(e.target.value)}
          className={inputClass}
        />
      </label>

      <label className="mt-4 block">
        <span className="font-semibold">Mobile number</span>
        <input
          name="phone"
          type="tel"
          inputMode="tel"
          required
          autoComplete="tel"
          placeholder="98765 43210"
          value={phone}
          onChange={(e) => onPhoneChange(e.target.value)}
          className={inputClass}
        />
      </label>

      <SubmitButton />
    </form>
  );
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="mt-6 min-h-14 w-full rounded-xl bg-teal-700 text-lg font-bold text-white active:bg-teal-800 disabled:bg-slate-400"
    >
      {pending ? "Booking…" : "Book this slot"}
    </button>
  );
}
