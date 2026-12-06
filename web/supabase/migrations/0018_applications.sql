-- Applications: the submissions themselves, plus the first anonymous-write
-- flow in this app that isn't live_sessions/live_responses, and the first
-- tables holding GDPR Art. 9 special-category data (health/dietary/
-- accessibility) and the first audit log / soft-delete pattern in the
-- codebase.
--
-- Anonymous writes follow the submitResponse() precedent (lib/actions/
-- live-sessions.ts): every public insert into these tables goes through a
-- server action using the service-role client, with authorization
-- reimplemented in plain application code. Unlike live_sessions, there is
-- NO public RLS policy and NO `anon` grant on any table in this file —
-- the applicant never gets a Supabase session, so there's nothing for a
-- public policy to safely expose (0016 already showed what goes wrong when
-- an anon-writable table gets a loose policy).

create table applications (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  exchange_id uuid not null references exchanges(id) on delete cascade,
  application_form_id uuid not null references application_forms(id) on delete cascade,
  status text not null default 'submitted'
    check (status in ('pending_guardian_confirmation', 'submitted', 'accepted', 'rejected')),
  -- Non-sensitive answers only, keyed by question id. Special-category
  -- answers (dietary/health/accessibility question types) never land here —
  -- see application_sensitive_data below.
  answers jsonb not null default '{}',
  applicant_name text not null,
  applicant_email text not null,
  applicant_dob date,
  is_minor boolean not null default false,
  -- The secret for the no-account "check my status" link emailed to the
  -- applicant. Public knowledge of this value is the only thing gating
  -- access to it, by design (same posture as a live_sessions join code) —
  -- there is deliberately no public SELECT policy on this table itself.
  status_token uuid not null default gen_random_uuid(),
  guardian_name text,
  guardian_email text,
  guardian_relationship text,
  guardian_consent_token uuid,
  guardian_consent_confirmed_at timestamptz,
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  decision_notes text,
  submitted_at timestamptz not null default now(),
  -- Right-to-erasure tombstone: eraseApplication() nulls/redacts content and
  -- sets this, but the row (and its status) survives so acceptance/
  -- rejection counts don't silently change after an erasure request.
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index applications_exchange_id_idx on applications (exchange_id);
create unique index applications_status_token_idx on applications (status_token);
create unique index applications_guardian_consent_token_idx on applications (guardian_consent_token)
  where guardian_consent_token is not null;

create trigger applications_set_updated_at
  before update on applications
  for each row execute function set_updated_at();

create trigger applications_check_org_matches_exchange
  before insert or update on applications
  for each row execute function check_org_matches_exchange();

-- Reused by every child table below: RLS only checks org_id, so without
-- this an authenticated writer could point org_id at their own org while
-- application_id belongs to someone else's — same class of hole
-- check_org_matches_exchange() already guards against elsewhere.
create or replace function check_org_matches_application()
returns trigger language plpgsql as $$
begin
  if not exists (
    select 1 from applications where id = new.application_id and org_id = new.org_id
  ) then
    raise exception 'application_id does not belong to org_id';
  end if;
  return new;
end;
$$;

-- Special-category data (GDPR Art. 9), deliberately split into its own
-- table rather than a jsonb column on `applications` — so a future tighter
-- policy ("only owner/admin can read this table") is a one-line RLS change,
-- not a data migration, and so it's structurally impossible to return it
-- from a query that only meant to select the general `applications` row.
create table application_sensitive_data (
  application_id uuid primary key references applications(id) on delete cascade,
  org_id uuid not null references organizations(id) on delete cascade,
  dietary_info text,
  health_accessibility text,
  created_at timestamptz not null default now()
);

create trigger application_sensitive_data_check_org
  before insert or update on application_sensitive_data
  for each row execute function check_org_matches_application();

create table application_documents (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references applications(id) on delete cascade,
  org_id uuid not null references organizations(id) on delete cascade,
  -- Matches the id of the file_upload question this document answers, so a
  -- form with more than one upload question (e.g. passport + a medical
  -- certificate) can tell them apart.
  question_id text,
  document_type text not null default 'other' check (document_type in ('passport', 'id_card', 'other')),
  storage_path text not null,
  file_name text not null,
  mime_type text,
  size_bytes bigint,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index application_documents_application_id_idx on application_documents (application_id);

create trigger application_documents_check_org
  before insert or update on application_documents
  for each row execute function check_org_matches_application();

-- First audit log in the codebase. GDPR accountability (Art. 5(2)) means
-- being able to show who looked at an applicant's sensitive data, not just
-- that RLS theoretically allowed it — every reveal/download/export/decision
-- writes a row here, never updated or deleted.
create table application_access_log (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references applications(id) on delete cascade,
  org_id uuid not null references organizations(id) on delete cascade,
  actor_user_id uuid not null references auth.users(id),
  action text not null check (action in ('viewed_sensitive', 'downloaded_document', 'exported', 'decision_made', 'erased')),
  created_at timestamptz not null default now()
);

create index application_access_log_application_id_idx on application_access_log (application_id);

create trigger application_access_log_check_org
  before insert on application_access_log
  for each row execute function check_org_matches_application();

alter table applications enable row level security;
alter table application_sensitive_data enable row level security;
alter table application_documents enable row level security;
alter table application_access_log enable row level security;

create policy "org members can manage their org's applications" on applications
  for all using (is_org_member(org_id)) with check (is_org_member(org_id));

create policy "org members can manage their org's sensitive application data" on application_sensitive_data
  for all using (is_org_member(org_id)) with check (is_org_member(org_id));

create policy "org members can manage their org's application documents" on application_documents
  for all using (is_org_member(org_id)) with check (is_org_member(org_id));

-- Access log: staff can read and append (every reveal/download/export/
-- decision is logged via the signed-in staff member's own request-scoped
-- client, never the admin client) but never update or delete — no policy
-- for those at all, so they're denied by default.
create policy "org members can read their org's access log" on application_access_log
  for select using (is_org_member(org_id));
create policy "org members can append to their org's access log" on application_access_log
  for insert with check (is_org_member(org_id));

grant select, insert, update, delete on applications to authenticated;
grant all on applications to service_role;

grant select, insert, update, delete on application_sensitive_data to authenticated;
grant all on application_sensitive_data to service_role;

grant select, insert, update, delete on application_documents to authenticated;
grant all on application_documents to service_role;

grant select, insert on application_access_log to authenticated;
grant all on application_access_log to service_role;

-- Private bucket for ID/passport/other applicant documents. No grants to
-- `anon` and no insert/update/delete policy for anyone — every write comes
-- from submitApplication()'s service-role client (bypasses storage RLS
-- entirely, same rationale as submitResponse()), so applicants never touch
-- storage.objects directly. Staff only ever read via a signed URL.
insert into storage.buckets (id, name, public)
values ('application-documents', 'application-documents', false)
on conflict (id) do nothing;

create policy "org members can read their org's application documents" on storage.objects
  for select using (
    bucket_id = 'application-documents'
    and is_org_member((storage.foldername(name))[1]::uuid)
  );
