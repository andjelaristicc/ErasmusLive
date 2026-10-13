-- Exchange-level staff roster: who works THIS exchange, and in what role
-- here (separate from their org-wide role in org_members). Schedule's
-- per-activity staff picker draws from this roster instead of the full org
-- member list, mirroring the "assign to camp, then assign to activity"
-- two-tier model.
create table exchange_staff (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  exchange_id uuid not null references exchanges(id) on delete cascade,
  org_member_id uuid not null references org_members(id) on delete cascade,
  role text not null default 'facilitator'
    check (role in ('team_leader', 'facilitator', 'logistics', 'support', 'other')),
  created_at timestamptz not null default now(),
  unique (exchange_id, org_member_id)
);

create index exchange_staff_exchange_id_idx on exchange_staff (exchange_id);

create trigger exchange_staff_check_org_matches_exchange
  before insert or update on exchange_staff
  for each row execute function check_org_matches_exchange();

-- Extra guard: the org_member being assigned must belong to this row's org_id
-- (org_members has no exchange_id of its own — org membership isn't
-- exchange-scoped), same pattern as activity_staff's consistency check.
create or replace function check_exchange_staff_consistency()
returns trigger language plpgsql as $$
begin
  if not exists (select 1 from org_members where id = new.org_member_id and org_id = new.org_id) then
    raise exception 'org_member_id does not belong to org_id';
  end if;
  return new;
end;
$$;

create trigger exchange_staff_check_consistency
  before insert or update on exchange_staff
  for each row execute function check_exchange_staff_consistency();

alter table exchange_staff enable row level security;

create policy "members can read their org's exchange staff" on exchange_staff
  for select using (is_org_member(org_id));
create policy "members can manage their org's exchange staff" on exchange_staff
  for all using (is_org_member(org_id)) with check (is_org_member(org_id));

grant select, insert, update, delete on exchange_staff to authenticated;
grant all on exchange_staff to service_role;
