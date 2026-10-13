create table participants (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  exchange_id uuid not null references exchanges(id) on delete cascade,
  full_name text not null,
  country text,
  email text,
  phone text,
  role text not null default 'participant' check (role in ('participant', 'group_leader', 'staff_observer')),
  -- Plain timestamp (no timezone) is deliberate: arrival/departure are wall-clock
  -- times at the exchange's venue. Staff entering and viewing them are almost
  -- always thinking in that local time, not UTC or their own browser's timezone
  -- — converting would silently shift displayed times and risk someone missing
  -- a pickup. Store and display literally; revisit only if cross-timezone travel
  -- legs become a real requirement.
  arrival_at timestamp,
  departure_at timestamp,
  notes text,
  custom_fields jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index participants_exchange_id_idx on participants (exchange_id);

create trigger participants_set_updated_at
  before update on participants
  for each row execute function set_updated_at();

-- Guard against org_id/exchange_id mismatch: RLS only checks org_id, so
-- without this, an authenticated user could point a participant row at
-- another org's exchange_id while claiming their own org_id.
create or replace function check_org_matches_exchange()
returns trigger language plpgsql as $$
begin
  if not exists (
    select 1 from exchanges where id = new.exchange_id and org_id = new.org_id
  ) then
    raise exception 'exchange_id does not belong to org_id';
  end if;
  return new;
end;
$$;

create trigger participants_check_org_matches_exchange
  before insert or update on participants
  for each row execute function check_org_matches_exchange();

alter table participants enable row level security;

create policy "members can read their org's participants" on participants
  for select using (is_org_member(org_id));

create policy "members can manage their org's participants" on participants
  for all using (is_org_member(org_id))
  with check (is_org_member(org_id));

grant select, insert, update, delete on participants to authenticated;
grant all on participants to service_role;
