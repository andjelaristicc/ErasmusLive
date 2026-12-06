-- Generalizes "one Application Form per exchange" into "several forms per
-- exchange", some of which are full applications (guardian consent, minor
-- detection, accept/reject, auto-create a participant) and some of which
-- are plain response-collecting forms ("generic" — just collect and show
-- answers, no decision workflow, no applicant-facing emails).
--
-- Deliberately generalizes the EXISTING application_forms/applications
-- tables rather than building a parallel system: answers jsonb,
-- application_sensitive_data, application_documents, and
-- application_access_log are already generic enough to serve either kind.

alter table application_forms
  add column kind text not null default 'application' check (kind in ('application', 'generic'));

alter table application_forms
  drop constraint if exists application_forms_exchange_id_key;

-- Only a generic-kind submission will ever actually leave these null —
-- submitApplication() still requires them at the application-code level
-- for kind = 'application', exactly as before.
alter table applications
  alter column applicant_name drop not null;
alter table applications
  alter column applicant_email drop not null;

-- Reusable, org-scoped starting points for new forms (blank forms are
-- created directly with no template). Immutable snapshots — "editing" a
-- template means loading it into a new form and saving that as a template
-- again, not updating this row in place.
create table form_templates (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  name text not null,
  kind text not null check (kind in ('application', 'generic')),
  title text not null,
  intro_text text,
  questions jsonb not null default '[]',
  requires_guardian_consent_under_age int not null default 18,
  created_at timestamptz not null default now()
);

create index form_templates_org_id_idx on form_templates (org_id);

alter table form_templates enable row level security;

create policy "org members can manage their org's form templates" on form_templates
  for all using (is_org_member(org_id)) with check (is_org_member(org_id));

grant select, insert, update, delete on form_templates to authenticated;
grant all on form_templates to service_role;
