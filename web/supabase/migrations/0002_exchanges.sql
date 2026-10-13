create table exchanges (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  name text not null,
  location text,
  country text,
  start_date date not null,
  end_date date not null,
  timezone text not null default 'Europe/Belgrade',
  status text not null default 'draft' check (status in ('draft', 'active', 'completed', 'archived')),
  settings jsonb not null default '{}',
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint exchanges_dates_valid check (end_date >= start_date)
);

create index exchanges_org_id_idx on exchanges (org_id);

create trigger exchanges_set_updated_at
  before update on exchanges
  for each row execute function set_updated_at();

alter table exchanges enable row level security;

create policy "members can read their org's exchanges" on exchanges
  for select using (is_org_member(org_id));

create policy "members can create exchanges" on exchanges
  for insert with check (is_org_member(org_id));

create policy "members can update their org's exchanges" on exchanges
  for update using (is_org_member(org_id))
  with check (is_org_member(org_id));

-- Same manual grants as 0001 — "Automatically expose new tables" is off in
-- this project, so ALTER DEFAULT PRIVILEGES from 0001 already covers
-- `authenticated` and `service_role` for this new table, but granting
-- explicitly here keeps this migration correct standalone (e.g. if default
-- privileges are ever reset).
grant select, insert, update, delete on exchanges to authenticated;
grant all on exchanges to service_role;
