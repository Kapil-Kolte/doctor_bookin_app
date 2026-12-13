"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { supabaseForUser } from "@/lib/supabase/server";
import { STATUSES } from "@/lib/queue";

const StatusInput = z.object({
  id: z.uuid(),
  status: z.enum(STATUSES),
});

export async function setStatus(id: string, status: string): Promise<{ error: string | null }> {
  const parsed = StatusInput.safeParse({ id, status });
  if (!parsed.success) return { error: "That change isn't allowed." };

  const supabase = await supabaseForUser();
  const { error } = await supabase.rpc("set_appointment_status", {
    p_id: parsed.data.id,
    p_status: parsed.data.status,
  });

  if (error) {
    if (error.code === "42501") return { error: "Your account isn't set up as staff." };
    if (error.code === "P0002") return { error: "That appointment no longer exists." };
    console.error("set_appointment_status failed", error.code, error.message);
    return { error: "Couldn't save. Please try again." };
  }

  revalidatePath("/staff");
  return { error: null };
}

export async function signOut() {
  const supabase = await supabaseForUser();
  await supabase.auth.signOut();
  redirect("/staff/login");
}
