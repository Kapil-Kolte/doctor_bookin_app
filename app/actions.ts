"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/server";
import { normalizeIndianMobile } from "@/lib/phone";
import {
  clinicDateOf,
  formatClinicDate,
  formatSlotTime,
  isDateBookable,
  isOnSlotGrid,
  isSunday,
} from "@/lib/slots";

export type BookingState =
  | { status: "idle" }
  | { status: "error"; message: string; slotTaken?: boolean }
  | { status: "success"; name: string; dateLabel: string; timeLabel: string };

const BookingInput = z.object({
  slot: z.string().refine(isOnSlotGrid, "Please pick a time slot."),
  name: z
    .string()
    .trim()
    .min(2, "Please enter your name (at least 2 letters).")
    .max(100, "Name is too long."),
  phone: z
    .string()
    .transform((v) => normalizeIndianMobile(v))
    .refine((v): v is string => v !== null, "Please enter a 10-digit mobile number."),
});

export async function bookSlot(_prev: BookingState, formData: FormData): Promise<BookingState> {
  const parsed = BookingInput.safeParse({
    slot: formData.get("slot") ?? "",
    name: formData.get("name") ?? "",
    phone: formData.get("phone") ?? "",
  });
  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message ?? "Please check your details." };
  }

  const { slot, name, phone } = parsed.data;
  const date = clinicDateOf(slot);
  if (!isDateBookable(date) || isSunday(date)) {
    return { status: "error", message: "That day can't be booked. Please pick another date." };
  }

  const { error } = await supabaseServer().rpc("book_slot", {
    p_slot: slot,
    p_name: name,
    p_phone: phone,
  });

  if (error) {
    revalidatePath("/");
    if (error.code === "23505") {
      return {
        status: "error",
        slotTaken: true,
        message: "Sorry, someone just took that slot — please pick another.",
      };
    }
    if (error.code === "P0001" || error.code === "23514") {
      return { status: "error", message: "That slot can no longer be booked. Please pick another." };
    }
    console.error("book_slot failed", error.code, error.message);
    return { status: "error", message: "Something went wrong. Please try again." };
  }

  revalidatePath("/");
  return {
    status: "success",
    name,
    dateLabel: formatClinicDate(date),
    timeLabel: formatSlotTime(slot),
  };
}
