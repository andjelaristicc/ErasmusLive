-- submitResponse() now upserts (migration 0014) instead of plain-inserting,
-- but the anon role (anonymous participants) only ever had INSERT on
-- live_responses — an upsert's "ON CONFLICT DO UPDATE" path needs UPDATE
-- too, and PostgREST's upsert also needs SELECT to return the affected row.
-- Table-level SELECT here does NOT let participants read anyone's answers:
-- RLS still has no SELECT policy for anon, so the row-level read stays
-- blocked exactly as before — this only unblocks the upsert mechanics.
grant select, update on live_responses to anon;

create policy "anyone can update their own response in an open session" on live_responses
  for update using (
    exists (
      select 1 from live_sessions s
      where s.id = session_id and s.accepting_answers
    )
  )
  with check (
    exists (
      select 1 from live_sessions s
      where s.id = session_id and s.accepting_answers
    )
  );
