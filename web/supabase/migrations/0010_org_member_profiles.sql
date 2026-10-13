-- Staff profile fields on org_members — same idea as SportsCampOrganizer's
-- User profile (name, nationality, dietary/allergy info for catering), kept
-- lightweight since Erasmus+ exchanges don't need a medical-record-grade
-- profile the way a youth sports camp enrolling minors does.
alter table org_members add column full_name text;
alter table org_members add column phone text;
alter table org_members add column nationality text;
alter table org_members add column dietary_restrictions text;
alter table org_members add column allergies text;
alter table org_members add column notes text;
