# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Clinic booking app.

- **Patients** book appointment slots from their phones.
- **Staff** see today's queue.

**Stack:** Next.js, Supabase (Postgres), deployed on Vercel.

Version one (patient booking page) is built. The double-booking guarantee lives in `supabase/migrations/` (unique constraint on `appointments.slot_start`; the table is locked and reachable only through the `get_booked_slots` / `book_slot` functions).

Staff queue lives at `/staff`, behind Supabase Auth (public sign-up off). Being signed in is not enough: the user must be in the `staff` table. Patient names and phones are readable only through `get_today_queue` / `set_appointment_status`, which check `is_staff()` in the database. Staff accounts are created with `scripts/add-staff.mjs` (service-role key from the terminal only, never `.env.local`).

Commands: `npm run dev`, `npm test` (unit), `npx supabase start` then `npm run db:test` (database guarantees, local only). Needs Node 22+.

## Workflow rules

1. **Plan first, then wait for a yes.** Before any feature, show a plan and stop. Start building only after the owner explicitly says yes.
2. **One-line trade-off for every technical choice.** Before committing to a choice (library, schema design, auth approach, rendering strategy and so on), state the trade-off in one line, for example: "Server Actions over API routes: less boilerplate, but harder to call from outside the app."

## Hard rules

### No double booking, enforced in the database
Two people must never get the same slot. The database enforces this with a constraint, so a second booking for a taken slot fails inside Postgres. Checks in the UI or in application code don't count as enforcement. They can improve the experience, but they are not the guarantee. The app must handle the database's rejection and show the patient a clear "slot just taken" message.

### Mobile first
- Design for phone screens first, then scale up to larger screens.
- Buttons and tap targets must be big enough to hit easily on a phone.
- Text must be easy to read on a small screen: a comfortable font size and strong contrast.

### Secrets live only in `.env`
- Never hardcode or commit passwords, keys, tokens or API secrets.
- All of them go in `.env` files, and `.env*` files must be git-ignored. Only a `.env.example` with placeholder values may be committed.
- In Next.js, any variable prefixed `NEXT_PUBLIC_` is sent to the browser. The Supabase service-role key and any other secret must never get that prefix. They may be used only in server-side code.
- On Vercel, set secrets as project environment variables, not in the code.
