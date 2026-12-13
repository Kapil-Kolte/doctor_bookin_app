-- Staff queue: who counts as staff, appointment status, and staff-only access
-- to patient names and phone numbers.

-- Being signed in is not enough: only users listed here are staff.
create table public.staff (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  created_at   timestamptz not null default now()
);
alter table public.staff enable row level security;
revoke all on table public.staff from anon, authenticated;
grant select, insert, update, delete on table public.staff to service_role;

alter table public.appointments
  add column status text not null default 'booked',
  add column status_updated_at timestamptz,
  add column status_updated_by uuid references auth.users (id) on delete set null,
  add constraint appointments_status_valid
    check (status in ('booked', 'arrived', 'done', 'no_show'));

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.staff s where s.user_id = auth.uid());
$$;

-- Today's appointments (clinic-local day), staff only.
create or replace function public.get_today_queue()
returns table (
  id           uuid,
  slot_start   timestamptz,
  patient_name text,
  phone        text,
  status       text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
begin
  if not public.is_staff() then
    raise exception 'not_staff' using errcode = '42501';
  end if;

  return query
    select a.id, a.slot_start, a.patient_name, a.phone, a.status
    from public.appointments a
    where a.slot_start >= (v_today::timestamp at time zone 'Asia/Kolkata')
      and a.slot_start <  ((v_today + 1)::timestamp at time zone 'Asia/Kolkata')
    order by a.slot_start;
end;
$$;

-- Mark one appointment's status, staff only. Records who and when.
create or replace function public.set_appointment_status(p_id uuid, p_status text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not public.is_staff() then
    raise exception 'not_staff' using errcode = '42501';
  end if;

  update public.appointments
  set status = p_status,
      status_updated_at = now(),
      status_updated_by = auth.uid()
  where id = p_id;

  if not found then
    raise exception 'appointment_not_found' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.is_staff() from public, anon;
revoke all on function public.get_today_queue() from public, anon;
revoke all on function public.set_appointment_status(uuid, text) from public, anon;
grant execute on function public.is_staff() to authenticated, service_role;
grant execute on function public.get_today_queue() to authenticated, service_role;
grant execute on function public.set_appointment_status(uuid, text) to authenticated, service_role;
