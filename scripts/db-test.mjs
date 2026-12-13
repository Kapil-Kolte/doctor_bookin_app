// Database guarantees test. Run against LOCAL Supabase only:
//   npx supabase start && npx supabase db reset
//   SUPABASE_URL=http://127.0.0.1:54321 SUPABASE_ANON_KEY=<local anon key> \
//   SUPABASE_SERVICE_ROLE_KEY=<local service role key> npm run db:test
// (The service role key is only needed for the staff-queue section.)
import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
if (!url || !key) {
  console.error("Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY (or SUPABASE_ANON_KEY) for local Supabase.");
  process.exit(1);
}
if (!/127\.0\.0\.1|localhost/.test(url)) {
  console.error("Refusing to run against a non-local database:", url);
  process.exit(1);
}

const db = createClient(url, key, { auth: { persistSession: false } });
const IST = 5.5 * 3600_000;
let failures = 0;

function check(label, ok, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? "  — " + detail : ""}`);
  if (!ok) failures++;
}

// A slot on a random future Mon–Sat, at a random time between 09:00 and 16:45 IST.
function randomFutureSlot() {
  for (;;) {
    const istNow = new Date(Date.now() + IST);
    const day = new Date(Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth(), istNow.getUTCDate()));
    day.setUTCDate(day.getUTCDate() + 1 + Math.floor(Math.random() * 28));
    if (day.getUTCDay() === 0) continue;
    const minute = 9 * 60 + 15 * Math.floor(Math.random() * 32);
    return new Date(day.getTime() + minute * 60_000 - IST).toISOString();
  }
}

function slotAt(daysAhead, hh, mm, { allowSunday = false } = {}) {
  const istNow = new Date(Date.now() + IST);
  const day = new Date(Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth(), istNow.getUTCDate()));
  day.setUTCDate(day.getUTCDate() + daysAhead);
  while (!allowSunday && day.getUTCDay() === 0) day.setUTCDate(day.getUTCDate() + 1);
  return new Date(day.getTime() + (hh * 60 + mm) * 60_000 - IST).toISOString();
}

function nextSunday(hh, mm) {
  for (let d = 1; d <= 7; d++) {
    const iso = slotAt(d, hh, mm, { allowSunday: true });
    if (new Date(new Date(iso).getTime() + IST).getUTCDay() === 0) return iso;
  }
}

const book = (slot, i = 0) =>
  db.rpc("book_slot", { p_slot: slot, p_name: `Race Patient ${i}`, p_phone: "9876543210" });

// 1. Race: 20 simultaneous bookings for one slot → exactly one wins.
{
  const slot = randomFutureSlot();
  const results = await Promise.all(Array.from({ length: 20 }, (_, i) => book(slot, i)));
  const wins = results.filter((r) => !r.error).length;
  const dupes = results.filter((r) => r.error?.code === "23505").length;
  check("20 concurrent bookings, same slot → exactly 1 succeeds", wins === 1, `wins=${wins}`);
  check("the other 19 fail with unique violation 23505", dupes === 19, `23505=${dupes}`);

  const { data } = await db.rpc("get_booked_slots", { day: new Date(new Date(slot).getTime() + IST).toISOString().slice(0, 10) });
  const seen = (data ?? []).filter((r) => new Date(r.slot_start).getTime() === new Date(slot).getTime()).length;
  check("get_booked_slots shows the slot once", seen === 1, `count=${seen}`);
}

// 2. Invalid slots are rejected by the database.
const invalid = [
  ["17:00 (after hours)", slotAt(2, 17, 0)],
  ["08:45 (before hours)", slotAt(2, 8, 45)],
  ["09:10 (off the 15-min grid)", slotAt(2, 9, 10)],
  ["a Sunday", nextSunday(10, 0)],
  ["in the past", "2020-01-06T04:30:00.000Z"], // Mon 6 Jan 2020, 10:00 IST
  ["more than 30 days ahead", slotAt(40, 10, 0)],
];
for (const [label, slot] of invalid) {
  const { error } = await book(slot);
  check(`rejects ${label}`, !!error, error?.code ?? "accepted!");
}

{
  const { error } = await db.rpc("book_slot", { p_slot: randomFutureSlot(), p_name: "Al", p_phone: "12345" });
  check("rejects a bad phone number", error?.code === "23514", error?.code ?? "accepted!");
}

// 3. The anon role cannot touch the table directly.
{
  const sel = await db.from("appointments").select("*").limit(1);
  check("anon cannot SELECT appointments", !!sel.error, sel.error?.code ?? `got ${sel.data?.length} rows`);
  const ins = await db.from("appointments").insert({ slot_start: randomFutureSlot(), patient_name: "Direct", phone: "9876543210" });
  check("anon cannot INSERT into appointments", !!ins.error, ins.error?.code ?? "inserted!");
}

// 4. Staff queue: only staff can read names/phones or change status.
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!serviceKey) {
  console.log("SKIP  staff-queue checks (set SUPABASE_SERVICE_ROLE_KEY to run them)");
} else {
  const admin = async (path, body, extra = {}) => {
    const res = await fetch(`${url}${path}`, {
      method: "POST",
      headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json", ...extra },
      body: JSON.stringify(body),
    });
    const text = await res.text();
    return { ok: res.ok, status: res.status, json: text ? JSON.parse(text) : null };
  };
  const tag = Date.now();
  const password = "test-password-123";
  const newUser = async (email) => (await admin("/auth/v1/admin/users", { email, password, email_confirm: true })).json;
  const signedIn = async (email) => {
    const c = createClient(url, key, { auth: { persistSession: false } });
    await c.auth.signInWithPassword({ email, password });
    return c;
  };

  const staffEmail = `staff-${tag}@test.local`;
  const otherEmail = `other-${tag}@test.local`;
  const staffUser = await newUser(staffEmail);
  await newUser(otherEmail);
  await admin("/rest/v1/staff", { user_id: staffUser.id, display_name: "Test Staff" }, { Prefer: "return=minimal" });
  const staff = await signedIn(staffEmail);
  const other = await signedIn(otherEmail);

  {
    const a = await db.rpc("get_today_queue");
    check("anon cannot read the queue", !!a.error, a.error?.code ?? "got rows!");
    const b = await db.rpc("set_appointment_status", { p_id: crypto.randomUUID(), p_status: "done" });
    check("anon cannot set a status", !!b.error, b.error?.code ?? "accepted!");
  }
  {
    const a = await other.rpc("get_today_queue");
    check("signed-in non-staff gets 42501 on the queue", a.error?.code === "42501", a.error?.code ?? "got rows!");
    const b = await other.rpc("set_appointment_status", { p_id: crypto.randomUUID(), p_status: "done" });
    check("signed-in non-staff gets 42501 on status", b.error?.code === "42501", b.error?.code ?? "accepted!");
  }
  {
    const signup = await createClient(url, key, { auth: { persistSession: false } }).auth.signUp({
      email: `signup-${tag}@test.local`,
      password,
    });
    check("public sign-up is refused", !!signup.error, signup.error?.message ?? "signed up!");
  }

  // Put a booking on today's date (direct insert as service role; skipped on Sundays).
  const todayIst = new Date(Date.now() + IST);
  if (todayIst.getUTCDay() === 0) {
    console.log("SKIP  today's-queue content checks (today is Sunday, clinic closed)");
  } else {
    const day = todayIst.toISOString().slice(0, 10);
    let todaySlot = null;
    for (let m = 9 * 60; m < 17 * 60 && !todaySlot; m += 15) {
      const iso = new Date(Date.parse(`${day}T00:00:00+05:30`) + m * 60_000).toISOString();
      const r = await admin("/rest/v1/appointments", { slot_start: iso, patient_name: "Queue Test", phone: "9876543210" }, { Prefer: "return=minimal" });
      if (r.ok) todaySlot = iso;
    }
    const q = await staff.rpc("get_today_queue");
    const rows = q.data ?? [];
    const mine = rows.find((r) => todaySlot && new Date(r.slot_start).getTime() === new Date(todaySlot).getTime());
    check("staff see today's booking with name and phone", !!mine && mine.patient_name && mine.phone, q.error?.code ?? `rows=${rows.length}`);
    const offDay = rows.filter((r) => new Date(new Date(r.slot_start).getTime() + IST).toISOString().slice(0, 10) !== day);
    check("queue contains only today's bookings", offDay.length === 0, `other-day rows=${offDay.length}`);

    if (mine) {
      for (const s of ["arrived", "done", "no_show"]) {
        const r = await staff.rpc("set_appointment_status", { p_id: mine.id, p_status: s });
        check(`staff can set ${s}`, !r.error, r.error?.code ?? "");
      }
      const bad = await staff.rpc("set_appointment_status", { p_id: mine.id, p_status: "cancelled" });
      check("invalid status 'cancelled' is rejected", bad.error?.code === "23514", bad.error?.code ?? "accepted!");
      const after = (await staff.rpc("get_today_queue")).data?.find((r) => r.id === mine.id);
      check("status is saved", after?.status === "no_show", after?.status);
      const rebook = await admin("/rest/v1/appointments", { slot_start: todaySlot, patient_name: "Rebook", phone: "9876543210" }, { Prefer: "return=minimal" });
      check("a no-show slot still can't be booked again", rebook.status === 409, `HTTP ${rebook.status}`);
    }
  }
  {
    const missing = await staff.rpc("set_appointment_status", { p_id: crypto.randomUUID(), p_status: "done" });
    check("unknown appointment id is reported", missing.error?.code === "P0002", missing.error?.code ?? "accepted!");
  }
}

console.log(failures ? `\n${failures} check(s) failed` : "\nAll database checks passed");
process.exit(failures ? 1 : 0);
