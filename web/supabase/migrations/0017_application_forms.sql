-- One configurable application form per exchange. Staff build it (questions
-- jsonb, same discriminated-union-by-type shape as live_sessions.slides);
-- prospective participants fill it in with no account at all.

create table application_forms (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  exchange_id uuid not null references exchanges(id) on delete cascade,
  title text not null default 'Application form',
  intro_text text,
  questions jsonb not null default '[]',
  is_open boolean not null default false,
  -- Applicants younger than this (as of the exchange's start date) trigger
  -- the parental/guardian consent flow. Configurable per form since the
  -- right threshold can vary by country/programme.
  requires_guardian_consent_under_age int not null default 18,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (exchange_id)
);

create index application_forms_org_id_idx on application_forms (org_id);

create trigger application_forms_set_updated_at
  before update on application_forms
  for each row execute function set_updated_at();

create trigger application_forms_check_org_matches_exchange
  before insert or update on application_forms
  for each row execute function check_org_matches_exchange();

alter table application_forms enable row level security;

create policy "org members can read their org's application forms" on application_forms
  for select using (is_org_member(org_id));
create policy "org members can manage their org's application forms" on application_forms
  for all using (is_org_member(org_id)) with check (is_org_member(org_id));

-- Public read of an open form's question config, so the unauthenticated
-- /apply page can render it with no staff session — mirrors live_sessions'
-- "one deliberately public table" precedent (0007). No sensitive data lives
-- in a form row, just question text, so this is safe to expose outright.
create policy "anyone can read an open application form" on application_forms
  for select using (is_open);

grant select, insert, update, delete on application_forms to authenticated;
grant select on application_forms to anon;
grant all on application_forms to service_role;
