// Shared by participant-view.tsx (tracks itself) and presenter-view.tsx
// (counts who's tracked) — must be the exact same channel name on both
// sides for Supabase Realtime Presence to see each other.
export function presenceChannelName(sessionId: string) {
  return `presence-${sessionId}`;
}
