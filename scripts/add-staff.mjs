// Create a staff account: an Auth user plus a row in public.staff.
//
// Usage (PowerShell):
//   $env:SUPABASE_URL="https://<ref>.supabase.co"; $env:SUPABASE_SERVICE_ROLE_KEY="<service role key>"
//   node scripts/add-staff.mjs nurse@clinic.in "a-strong-password" "Nurse Asha"
//
// The service-role key bypasses all database rules. Pass it only in your
// terminal for this script: never put it in .env.local or any NEXT_PUBLIC_ variable.

const [email, password, displayName = null] = process.argv.slice(2);
const url = process.env.SUPABASE_URL?.replace(/\/$/, "");
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!email || !password) {
  console.error('Usage: node scripts/add-staff.mjs <email> <password> ["Display Name"]');
  process.exit(1);
}
if (!url || !serviceKey) {
  console.error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in this terminal first.");
  process.exit(1);
}
if (password.length < 8) {
  console.error("Use a password of at least 8 characters.");
  process.exit(1);
}

const headers = {
  apikey: serviceKey,
  Authorization: `Bearer ${serviceKey}`,
  "Content-Type": "application/json",
};

async function call(path, body, extraHeaders = {}) {
  const res = await fetch(`${url}${path}`, {
    method: "POST",
    headers: { ...headers, ...extraHeaders },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    /* non-JSON error body */
  }
  if (!res.ok) {
    const msg = json?.msg ?? json?.message ?? json?.error_description ?? text;
    throw new Error(`${path} → ${res.status}: ${msg}`);
  }
  return json;
}

try {
  const user = await call("/auth/v1/admin/users", { email, password, email_confirm: true });
  await call(
    "/rest/v1/staff",
    { user_id: user.id, display_name: displayName },
    { Prefer: "return=minimal" },
  );
  console.log(`Staff account ready: ${email}${displayName ? ` (${displayName})` : ""}`);
} catch (err) {
  console.error("Failed:", err.message);
  process.exit(1);
}
