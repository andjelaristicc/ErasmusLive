-- How long to keep applicant data is a programme/National-Agency question,
-- not something to hardcode — null means "no automatic policy yet, decide
-- and set this before relying on it." See GDPR.md.
alter table organizations
  add column applicant_data_retention_days int;
