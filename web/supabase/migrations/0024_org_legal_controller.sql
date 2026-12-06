-- GDPR controller identification, shown on public-facing pages (the
-- application form and the participant document-upload page) that handle
-- personal data. Separate from the display `name`/`location`/`country`
-- already on organizations — those are informal; this is the exact legal
-- entity name and postal address a privacy notice is required to name.
-- Both nullable: falls back to the org's display name with no address line
-- until someone fills this in (see GDPR.md's "privacy notice" open item).
alter table organizations
  add column legal_controller_name text,
  add column legal_controller_address text;
