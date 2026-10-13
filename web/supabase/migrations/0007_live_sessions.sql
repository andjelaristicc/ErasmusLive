create table live_sessions (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  exchange_id uuid references exchanges(id) on delete set null,
  code text not null unique,
  title text not null default 'Untitled session',
  slides jsonb not null default '[]',
  current_slide_index int not null default 0,
  accepting_answers boolean not null default true,
  anonymous boolean not null default false,
  status text not null default 'draft' check (status in ('draft', 'active', 'ended')),
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index live_sessions_org_id_idx on live_sessions (org_id);
create index live_sessions_code_idx on live_sessions (code);

create trigger live_sessions_set_updated_at
  before update on live_sessions
  for each row execute function set_updated_at();

-- exchange_id is nullable (sessions can be standalone) so the generic
-- check_org_matches_exchange() trigger (which assumes NOT NULL) doesn't apply
-- as-is; a lighter variant that only checks when exchange_id is set.
create or replace function check_org_matches_exchange_if_set()
returns trigger language plpgsql as $$
begin
  if new.exchange_id is not null and not exists (
    select 1 from exchanges where id = new.exchange_id and org_id = new.org_id
  ) then
    raise exception 'exchange_id does not belong to org_id';
  end if;
  return new;
end;
$$;

create trigger live_sessions_check_org_matches_exchange
  before insert or update on live_sessions
  for each row execute function check_org_matches_exchange_if_set();

create table live_responses (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references live_sessions(id) on delete cascade,
  slide_index int not null,
  participant_name text not null,
  participant_token text not null,
  value jsonb not null,
  question text,
  points int,
  created_at timestamptz not null default now()
);

create index live_responses_session_id_idx on live_responses (session_id);
create index live_responses_session_slide_idx on live_responses (session_id, slide_index);

create table live_session_templates (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  name text not null,
  slides jsonb not null default '[]',
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index live_session_templates_org_id_idx on live_session_templates (org_id);

create trigger live_session_templates_set_updated_at
  before update on live_session_templates
  for each row execute function set_updated_at();

alter table live_sessions enable row level security;
alter table live_responses enable row level security;
alter table live_session_templates enable row level security;

-- live_sessions: readable by anyone (no sensitive data in a session row — just
-- quiz questions/state), but only org members can write. This is the one
-- deliberately public table in the app, because participants joining by code
-- have no account at all.
create policy "anyone can read a live session" on live_sessions
  for select using (true);

create policy "org members can manage their org's live sessions" on live_sessions
  for insert with check (is_org_member(org_id));
create policy "org members can update their org's live sessions" on live_sessions
  for update using (is_org_member(org_id)) with check (is_org_member(org_id));
create policy "org members can delete their org's live sessions" on live_sessions
  for delete using (is_org_member(org_id));

-- live_responses: anyone can submit into a session that's actually accepting
-- answers right now (the FK also means session_id must be real). Only org
-- members of that session's org can read responses — participants never do,
-- same as the legacy app.
create policy "anyone can submit a response to an open session" on live_responses
  for insert with check (
    exists (
      select 1 from live_sessions s
      where s.id = session_id and s.accepting_answers
    )
  );

create policy "org members can read responses to their org's sessions" on live_responses
  for select using (
    exists (
      select 1 from live_sessions s
      where s.id = session_id and is_org_member(s.org_id)
    )
  );

create policy "org members can delete responses to their org's sessions" on live_responses
  for delete using (
    exists (
      select 1 from live_sessions s
      where s.id = session_id and is_org_member(s.org_id)
    )
  );

-- live_session_templates: staff-only, no public access at all.
create policy "org members can read their org's templates" on live_session_templates
  for select using (is_org_member(org_id));
create policy "org members can manage their org's templates" on live_session_templates
  for all using (is_org_member(org_id)) with check (is_org_member(org_id));

-- Explicit grants for `anon` too this time (not just authenticated/service_role)
-- since "Automatically expose new tables" is off for this project and
-- participants genuinely have no Supabase session at all.
grant select, insert, update, delete on live_sessions to authenticated;
grant select, insert on live_sessions to anon;
grant all on live_sessions to service_role;

grant select, insert, delete on live_responses to authenticated;
grant insert on live_responses to anon;
grant all on live_responses to service_role;

grant select, insert, update, delete on live_session_templates to authenticated;
grant all on live_session_templates to service_role;

-- Enable Realtime (Postgres Changes) for the two tables that need live sync.
alter publication supabase_realtime add table live_sessions;
alter publication supabase_realtime add table live_responses;
