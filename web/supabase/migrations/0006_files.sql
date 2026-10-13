create table files (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  exchange_id uuid not null references exchanges(id) on delete cascade,
  day_id uuid references days(id) on delete set null,
  activity_id uuid references activities(id) on delete set null,
  storage_path text not null,
  file_name text not null,
  mime_type text,
  size_bytes bigint,
  uploaded_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create index files_exchange_id_idx on files (exchange_id);

create trigger files_check_org_matches_exchange
  before insert or update on files
  for each row execute function check_org_matches_exchange();

alter table files enable row level security;

create policy "members can read their org's files" on files
  for select using (is_org_member(org_id));
create policy "members can manage their org's files" on files
  for all using (is_org_member(org_id)) with check (is_org_member(org_id));

grant select, insert, update, delete on files to authenticated;
grant all on files to service_role;

-- Storage bucket for the actual file bytes. Private (not public) — every
-- read/write goes through the policies below, keyed off the {org_id}/... path
-- prefix, mirroring the same org isolation as every other table.
insert into storage.buckets (id, name, public)
values ('exchange-files', 'exchange-files', false)
on conflict (id) do nothing;

create policy "org members can read their org's storage files" on storage.objects
  for select using (
    bucket_id = 'exchange-files'
    and is_org_member((storage.foldername(name))[1]::uuid)
  );

create policy "org members can upload to their org's storage folder" on storage.objects
  for insert with check (
    bucket_id = 'exchange-files'
    and is_org_member((storage.foldername(name))[1]::uuid)
  );

create policy "org members can delete their org's storage files" on storage.objects
  for delete using (
    bucket_id = 'exchange-files'
    and is_org_member((storage.foldername(name))[1]::uuid)
  );
