-- A lightweight staff-only "done/not done" triage flag, independent of the
-- accept/reject decision — lets staff mark an application as reviewed
-- without having to decide on it yet. Covered by the existing "org members
-- can manage their org's applications" `for all` policy (migration 0018),
-- so no RLS change is needed.

alter table applications
  add column flagged boolean not null default false;
