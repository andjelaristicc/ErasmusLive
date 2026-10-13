-- A participant can only have one live answer per slide. Without this,
-- a double-tap, a dropped network request that the client retries, or two
-- browser tabs open to the same session all insert a second row for the
-- same person/slide — double-counting their vote in results and the
-- leaderboard. submitResponse() now upserts against this constraint instead
-- of plain-inserting, so a resubmission replaces rather than duplicates.
--
-- The recovered legacy "team_pick" data has real duplicates (the old app let
-- people change their team pick, and the UI already takes "last one wins" —
-- see renderLiveChart's team_pick branch) — dedup down to the most recent
-- row per (session, slide, participant) before the constraint can apply.
delete from live_responses a using live_responses b
where a.session_id = b.session_id
  and a.slide_index = b.slide_index
  and a.participant_token = b.participant_token
  and a.created_at < b.created_at;

alter table live_responses
  add constraint live_responses_one_per_slide unique (session_id, slide_index, participant_token);
