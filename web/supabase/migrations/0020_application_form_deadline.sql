-- Optional hard deadline for an application form, on top of the existing
-- manual is_open toggle. Both gates must pass for the form to be
-- considered open — is_open stays the staff master switch, closes_at is an
-- additional auto-close that needs no cron (it's just compared against
-- now() at request time, in both the public RLS policy and the app-layer
-- check in submitApplication()).

alter table application_forms
  add column closes_at timestamptz;

drop policy if exists "anyone can read an open application form" on application_forms;

create policy "anyone can read an open application form" on application_forms
  for select using (is_open and (closes_at is null or closes_at > now()));
