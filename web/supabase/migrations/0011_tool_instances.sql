-- Shared persistence for the bonus tools (Table Tennis, Parameter Picker,
-- Social Bingo, Music & Movie Quiz, Nicknames). One table instead of five —
-- each tool's state is just a JSON blob with a different shape, same way
-- live_sessions.slides already works. Scoped per-exchange (optionally —
-- exchange_id is nullable for a standalone tool) so a tournament bracket or
-- bingo set built by one organizer is visible to any teammate on that
-- exchange, the same model as live_sessions.
create table tool_instances (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  exchange_id uuid references exchanges(id) on delete set null,
  tool_type text not null check (tool_type in ('table_tennis', 'parameter_picker', 'bingo', 'music_quiz', 'nicknames')),
  title text not null default 'Untitled',
  data jsonb not null default '{}',
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index tool_instances_org_id_idx on tool_instances (org_id);
create index tool_instances_exchange_id_idx on tool_instances (exchange_id);
create index tool_instances_tool_type_idx on tool_instances (tool_type);

create trigger tool_instances_set_updated_at
  before update on tool_instances
  for each row execute function set_updated_at();

-- exchange_id is nullable (same reasoning as live_sessions) so the generic
-- check_org_matches_exchange() trigger doesn't apply as-is.
create trigger tool_instances_check_org_matches_exchange
  before insert or update on tool_instances
  for each row execute function check_org_matches_exchange_if_set();

alter table tool_instances enable row level security;

create policy "members can read their org's tool instances" on tool_instances
  for select using (is_org_member(org_id));
create policy "members can manage their org's tool instances" on tool_instances
  for all using (is_org_member(org_id)) with check (is_org_member(org_id));

grant select, insert, update, delete on tool_instances to authenticated;
grant all on tool_instances to service_role;
