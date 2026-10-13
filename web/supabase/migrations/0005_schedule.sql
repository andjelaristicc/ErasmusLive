create table days (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  exchange_id uuid not null references exchanges(id) on delete cascade,
  date date not null,
  day_number int not null,
  label text,
  unique (exchange_id, date)
);

create index days_exchange_id_idx on days (exchange_id);

create trigger days_check_org_matches_exchange
  before insert or update on days
  for each row execute function check_org_matches_exchange();

create table activities (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  exchange_id uuid not null references exchanges(id) on delete cascade,
  day_id uuid not null references days(id) on delete cascade,
  title text not null,
  description text,
  location text,
  start_time time not null,
  end_time time,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint activities_time_valid check (end_time is null or end_time > start_time)
);

create index activities_day_id_idx on activities (day_id);

create trigger activities_set_updated_at
  before update on activities
  for each row execute function set_updated_at();

create trigger activities_check_org_matches_exchange
  before insert or update on activities
  for each row execute function check_org_matches_exchange();

-- Extra guard: the day must actually belong to this activity's exchange_id.
create or replace function check_activity_day_same_exchange()
returns trigger language plpgsql as $$
begin
  if not exists (select 1 from days where id = new.day_id and exchange_id = new.exchange_id) then
    raise exception 'day_id does not belong to exchange_id';
  end if;
  return new;
end;
$$;

create trigger activities_check_day_same_exchange
  before insert or update on activities
  for each row execute function check_activity_day_same_exchange();

create table activity_staff (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  exchange_id uuid not null references exchanges(id) on delete cascade,
  activity_id uuid not null references activities(id) on delete cascade,
  org_member_id uuid not null references org_members(id) on delete cascade,
  unique (activity_id, org_member_id)
);

create index activity_staff_activity_id_idx on activity_staff (activity_id);
create index activity_staff_org_member_id_idx on activity_staff (org_member_id);

create trigger activity_staff_check_org_matches_exchange
  before insert or update on activity_staff
  for each row execute function check_org_matches_exchange();

-- Extra guard: the activity must belong to this row's exchange_id, and the
-- staff member must belong to this row's org_id (org_members has no
-- exchange_id of its own — org membership isn't exchange-scoped).
create or replace function check_activity_staff_consistency()
returns trigger language plpgsql as $$
begin
  if not exists (select 1 from activities where id = new.activity_id and exchange_id = new.exchange_id) then
    raise exception 'activity_id does not belong to exchange_id';
  end if;
  if not exists (select 1 from org_members where id = new.org_member_id and org_id = new.org_id) then
    raise exception 'org_member_id does not belong to org_id';
  end if;
  return new;
end;
$$;

create trigger activity_staff_check_consistency
  before insert or update on activity_staff
  for each row execute function check_activity_staff_consistency();

alter table days enable row level security;
alter table activities enable row level security;
alter table activity_staff enable row level security;

create policy "members can read their org's days" on days
  for select using (is_org_member(org_id));
create policy "members can manage their org's days" on days
  for all using (is_org_member(org_id)) with check (is_org_member(org_id));

create policy "members can read their org's activities" on activities
  for select using (is_org_member(org_id));
create policy "members can manage their org's activities" on activities
  for all using (is_org_member(org_id)) with check (is_org_member(org_id));

create policy "members can read their org's activity staff" on activity_staff
  for select using (is_org_member(org_id));
create policy "members can manage their org's activity staff" on activity_staff
  for all using (is_org_member(org_id)) with check (is_org_member(org_id));

grant select, insert, update, delete on days to authenticated;
grant all on days to service_role;
grant select, insert, update, delete on activities to authenticated;
grant all on activities to service_role;
grant select, insert, update, delete on activity_staff to authenticated;
grant all on activity_staff to service_role;
