-- Separate from the existing `participants.notes` column, which CSV import
-- also writes into (any "note"/"comment"/"allerg" header auto-maps there) —
-- that makes it unsafe for staff commentary, since a re-import can silently
-- overwrite it. `staff_notes` is never touched by import, only by staff
-- typing directly into the participant detail page.
alter table participants add column staff_notes text;
