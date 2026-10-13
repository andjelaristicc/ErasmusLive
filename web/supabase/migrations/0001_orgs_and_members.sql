-- Organizations & membership foundation.
-- One active organization per user (confirmed product decision — see plan).

create extension if not exists pgcrypto;

create table organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table org_members (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  email text, -- denormalized from auth.users at creation/accept time, for display in the roster
  invited_email text,
  invite_token uuid,
  role text not null check (role in ('owner', 'admin', 'staff')),
  status text not null default 'pending' check (status in ('pending', 'active', 'removed')),
  created_at timestamptz not null default now(),
  unique (org_id, user_id),
  unique (org_id, invited_email),
  constraint org_members_identity check (
    (status = 'pending' and user_id is null and invited_email is not null)
    or (status <> 'pending' and user_id is not null)
  )
);

-- One *active* org per user account (confirmed: no multi-org switching in this MVP).
create unique index org_members_one_active_org_per_user
  on org_members (user_id)
  where status = 'active';

create index org_members_invite_token_idx on org_members (invite_token)
  where invite_token is not null;

create or replace function set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger organizations_set_updated_at
  before update on organizations
  for each row execute function set_updated_at();

-- RLS helper functions -------------------------------------------------

create or replace function is_org_member(p_org_id uuid)
returns boolean language sql stable security definer
set search_path = public as $$
  select exists (
    select 1 from org_members
    where org_id = p_org_id
      and user_id = auth.uid()
      and status = 'active'
  );
$$;

create or replace function has_org_role(p_org_id uuid, roles text[])
returns boolean language sql stable security definer
set search_path = public as $$
  select exists (
    select 1 from org_members
    where org_id = p_org_id
      and user_id = auth.uid()
      and status = 'active'
      and role = any(roles)
  );
$$;

-- Row Level Security -----------------------------------------------------

alter table organizations enable row level security;
alter table org_members enable row level security;

create policy "members can read their org" on organizations
  for select using (is_org_member(id));

create policy "owner can update org" on organizations
  for update using (has_org_role(id, array['owner']))
  with check (has_org_role(id, array['owner']));

-- Org creation happens via a server action using the service role
-- (bypasses RLS) so the very first owner row can be inserted atomically
-- alongside the organization row. No client-side insert policy needed.

create policy "members can read their org roster" on org_members
  for select using (is_org_member(org_id));

create policy "owner/admin can manage members" on org_members
  for all using (has_org_role(org_id, array['owner', 'admin']))
  with check (has_org_role(org_id, array['owner', 'admin']));

create policy "member can update own row" on org_members
  for update using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Privilege grants ---------------------------------------------------------
-- This project has "Automatically expose new tables" turned off (deliberately —
-- it's the safer default), which means Supabase's usual automatic GRANTs never
-- run. Without these, even service_role gets a plain Postgres "permission
-- denied," independent of RLS. Every future migration needs the same grants
-- for any new table — the ALTER DEFAULT PRIVILEGES lines below make that
-- automatic from here on.

grant usage on schema public to authenticated, service_role;

grant select, insert, update, delete on organizations to authenticated;
grant all on organizations to service_role;

grant select, insert, update, delete on org_members to authenticated;
grant all on org_members to service_role;

alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public
  grant all on tables to service_role;
