-- Organization profile fields, editable from Organization settings
-- (previously the org only had name/slug, set once at creation and never
-- editable afterwards).
alter table organizations
  add column location text,
  add column country text,
  add column contact_email text;
