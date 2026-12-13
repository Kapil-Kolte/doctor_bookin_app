-- Version one: patient appointments.
-- The database is the single source of truth for "no double booking".

create table public.appointments (
  id           uuid primary key default gen_random_uuid(),
  slot_start   timestamptz not null,
  patient_name text not null,
  phone        text not null,
  created_at   timestamptz not null default now(),

  -- THE guarantee: one row per slot. Concurrent inserts for the same slot
  -- race inside Postgres; exactly one wins, the rest get SQLSTATE 23505.
  constraint appointments_slot_unique unique (slot_start),

  -- Slots start on a 15-minute boundary (clinic local time), whole minutes only.
  constraint appointments_slot_on_grid check (
    date_trunc('minute', slot_start) = slot_start
    and extract(minute from (slot_start at time zone 'Asia/Kolkata'))::int % 15 = 0
  ),
  -- Opening hours: first slot 09:00, last slot 16:45 (ends 17:00).
  constraint appointments_slot_in_hours check (
    (slot_start at time zone 'Asia/Kolkata')::time between time '09:00' and time '16:45'
  ),
  -- Closed on Sundays (ISO day 7).
  constraint appointments_slot_not_sunday check (
    extract(isodow from (slot_start at time zone 'Asia/Kolkata')) <> 7
  ),
  constraint appointments_name_length check (
    char_length(btrim(patient_name)) between 2 and 100
  ),
  -- Indian 10-digit mobile, stored without +91.
  constraint appointments_phone_format check (phone ~ '^[6-9][0-9]{9}$')
);

-- Lock the table down completely: no direct access for browser roles.
alter table public.appointments enable row level security;
revoke all on table public.appointments from anon, authenticated;

-- Taken times for one clinic-local day. Returns times only: never names or phones.
create or replace function public.get_booked_slots(day date)
returns table (slot_start timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select a.slot_start
  from public.appointments a
  where a.slot_start >= (day::timestamp at time zone 'Asia/Kolkata')
    and a.slot_start <  ((day + 1)::timestamp at time zone 'Asia/Kolkata')
  order by a.slot_start;
$$;

-- Book one slot. Time-dependent rules live here (a CHECK can't use now()).
-- The unique constraint above still decides any race.
create or replace function public.book_slot(p_slot timestamptz, p_name text, p_phone text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
begin
  if p_slot <= now() then
    raise exception 'slot_in_past' using errcode = 'P0001';
  end if;

  if (p_slot at time zone 'Asia/Kolkata')::date > v_today + 30 then
    raise exception 'slot_too_far_ahead' using errcode = 'P0001';
  end if;

  insert into public.appointments (slot_start, patient_name, phone)
  values (p_slot, btrim(p_name), p_phone)
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.get_booked_slots(date) from public;
revoke all on function public.book_slot(timestamptz, text, text) from public;
grant execute on function public.get_booked_slots(date) to anon, authenticated, service_role;
grant execute on function public.book_slot(timestamptz, text, text) to anon, authenticated, service_role;
