-- Secure, time-limited links for an already-accepted participant to upload
-- logistics documents (travel invoices/receipts, boarding passes/tickets)
-- for reimbursement -- the participant-side analogue of
-- application_documents, modeled on a standalone upload tool a colleague
-- built separately, folded in here so the files land next to the rest of
-- a participant's record instead of a second system.
--
-- One link per participant (upsert on participant_id): "Generate link"
-- always replaces whatever link existed before, so a leaked link can be
-- invalidated just by generating a new one.
create table participant_upload_links (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  exchange_id uuid not null references exchanges(id) on delete cascade,
  participant_id uuid not null references participants(id) on delete cascade,
  token uuid not null default gen_random_uuid(),
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique (participant_id)
);

create unique index participant_upload_links_token_idx on participant_upload_links (token);

create trigger participant_upload_links_check_org
  before insert or update on participant_upload_links
  for each row execute function check_org_matches_exchange();

create table participant_documents (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  exchange_id uuid not null references exchanges(id) on delete cascade,
  participant_id uuid not null references participants(id) on delete cascade,
  document_type text not null default 'other' check (document_type in ('invoice_receipt', 'boarding_pass', 'other')),
  storage_path text not null,
  file_name text not null,
  mime_type text,
  size_bytes bigint,
  created_at timestamptz not null default now(),
  -- Deliberately manual, staff-driven deletion (not auto-delete-on-download):
  -- a failed/partial download, or a second staff member needing the file
  -- later, shouldn't silently lose it. Same soft-delete shape as
  -- application_documents.deleted_at.
  deleted_at timestamptz
);

create index participant_documents_participant_id_idx on participant_documents (participant_id);

create trigger participant_documents_check_org
  before insert or update on participant_documents
  for each row execute function check_org_matches_exchange();

alter table participant_upload_links enable row level security;
alter table participant_documents enable row level security;

create policy "org members can manage their org's upload links" on participant_upload_links
  for all using (is_org_member(org_id)) with check (is_org_member(org_id));

create policy "org members can manage their org's participant documents" on participant_documents
  for all using (is_org_member(org_id)) with check (is_org_member(org_id));

grant select, insert, update, delete on participant_upload_links to authenticated;
grant all on participant_upload_links to service_role;

grant select, insert, update, delete on participant_documents to authenticated;
grant all on participant_documents to service_role;

-- Private bucket, same posture as application-documents: no anon grants and
-- no public write policy -- every public upload goes through the
-- service-role client in submitParticipantDocument(), never direct storage
-- access from the upload page itself.
insert into storage.buckets (id, name, public)
values ('participant-documents', 'participant-documents', false)
on conflict (id) do nothing;

create policy "org members can read their org's participant documents" on storage.objects
  for select using (
    bucket_id = 'participant-documents'
    and is_org_member((storage.foldername(name))[1]::uuid)
  );
