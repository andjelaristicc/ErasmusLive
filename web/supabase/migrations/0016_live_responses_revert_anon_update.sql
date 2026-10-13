-- submitResponse() now writes via the admin client (service role, bypasses
-- RLS entirely) instead of the anon-scoped one — Postgres's own upsert
-- conflict-detection needs SELECT visibility that anon, having no verifiable
-- identity, can't safely be granted without also letting any participant
-- read everyone else's answers via the public anon key.
--
-- That makes migration 0015's anon UPDATE policy both unused AND a real
-- hole on its own: it had no check that you were updating YOUR OWN row, so
-- anyone holding the public anon key could overwrite any other participant's
-- answer in any session currently accepting answers. Drop it along with the
-- select/update grants it depended on.
drop policy if exists "anyone can update their own response in an open session" on live_responses;
revoke select, update on live_responses from anon;
