-- Needed to compute speed_quiz's time-bonus score server-side (legacy did
-- this client-side against `active.slideTs`, trusting the participant's own
-- clock — computing it server-side against when the slide actually changed
-- is both more faithful to "server is authoritative" and harder to fake).
alter table live_sessions add column slide_started_at timestamptz not null default now();
