create table rooms (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  exchange_id uuid not null references exchanges(id) on delete cascade,
  name text not null,
  capacity int,
  notes text,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create index rooms_exchange_id_idx on rooms (exchange_id);

create trigger rooms_check_org_matches_exchange
  before insert or update on rooms
  for each row execute function check_org_matches_exchange();

-- One room per participant at a time (no date-ranged reassignment in this
-- MVP — reassigning just moves them, history isn't tracked). Simpler than
-- the original per-date-range design; revisit only if mid-exchange room
-- changes with history actually become a real requirement.
create table room_assignments (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  exchange_id uuid not null references exchanges(id) on delete cascade,
  room_id uuid not null references rooms(id) on delete cascade,
  participant_id uuid not null references participants(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (participant_id)
);

create index room_assignments_room_id_idx on room_assignments (room_id);

create trigger room_assignments_check_org_matches_exchange
  before insert or update on room_assignments
  for each row execute function check_org_matches_exchange();

-- Extra guard beyond org/exchange match: the room and the participant must
-- both actually belong to THIS assignment's exchange_id too (e.g. block
-- assigning a room from exchange A to a participant of exchange B, even if
-- both happen to be in the same org).
create or replace function check_assignment_same_exchange()
returns trigger language plpgsql as $$
begin
  if not exists (select 1 from rooms where id = new.room_id and exchange_id = new.exchange_id) then
    raise exception 'room_id does not belong to exchange_id';
  end if;
  if not exists (select 1 from participants where id = new.participant_id and exchange_id = new.exchange_id) then
    raise exception 'participant_id does not belong to exchange_id';
  end if;
  return new;
end;
$$;

create trigger room_assignments_check_same_exchange
  before insert or update on room_assignments
  for each row execute function check_assignment_same_exchange();

alter table rooms enable row level security;
alter table room_assignments enable row level security;

create policy "members can read their org's rooms" on rooms
  for select using (is_org_member(org_id));

create policy "members can manage their org's rooms" on rooms
  for all using (is_org_member(org_id))
  with check (is_org_member(org_id));

create policy "members can read their org's room assignments" on room_assignments
  for select using (is_org_member(org_id));

create policy "members can manage their org's room assignments" on room_assignments
  for all using (is_org_member(org_id))
  with check (is_org_member(org_id));

grant select, insert, update, delete on rooms to authenticated;
grant all on rooms to service_role;
grant select, insert, update, delete on room_assignments to authenticated;
grant all on room_assignments to service_role;
