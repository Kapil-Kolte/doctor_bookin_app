"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { supabaseForUser } from "@/lib/supabase/server";

export type LoginState = { error: string | null };

const LoginInput = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

export async function signIn(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = LoginInput.safeParse({
    email: formData.get("email") ?? "",
    password: formData.get("password") ?? "",
  });
  if (!parsed.success) return { error: "Please enter your email and password." };

  const supabase = await supabaseForUser();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  // Same message for unknown email and wrong password: don't reveal which.
  if (error) return { error: "Email or password is wrong." };

  redirect("/staff");
}
