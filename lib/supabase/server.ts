import "server-only";
import { cookies } from "next/headers";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";

// Supabase now calls the anon key the "publishable" key; accept either name.
export function supabaseEnv(): { url: string; anonKey: string } | null {
  const url = process.env.SUPABASE_URL;
  const anonKey = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
  return url && anonKey ? { url, anonKey } : null;
}

function env(): { url: string; anonKey: string } {
  const e = supabaseEnv();
  if (!e) {
    throw new Error(
      "Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY (or SUPABASE_ANON_KEY) in .env.local, then restart the dev server",
    );
  }
  return e;
}

// Patient-facing client: no session, anon role. The anon role can only
// execute get_booked_slots and book_slot; the appointments table is locked.
export function supabaseServer(): SupabaseClient {
  const { url, anonKey } = env();
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

// Staff client: carries the signed-in user's session from cookies, so
// auth.uid() works in the database. Still server-only, still the anon key.
export async function supabaseForUser(): Promise<SupabaseClient> {
  const { url, anonKey } = env();
  const cookieStore = await cookies();
  return createServerClient(url, anonKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(toSet) {
        try {
          for (const { name, value, options } of toSet) cookieStore.set(name, value, options);
        } catch {
          // Called from a Server Component, where cookies are read-only.
          // proxy.ts refreshes the session, so this is safe to ignore.
        }
      },
    },
  });
}
