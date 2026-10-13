import type { SupabaseClient } from "@supabase/supabase-js";
import type { Slide } from "@/lib/live/types";

export type SessionWithStats = {
  id: string;
  title: string;
  code: string;
  status: "draft" | "active" | "ended";
  exchange_id: string | null;
  anonymous: boolean;
  created_at: string;
  updated_at: string;
  slideCount: number;
  participantCount: number;
  responseCount: number;
};

/** Attaches slide/participant/response counts to a list of live_sessions rows in one extra query, instead of N+1. */
export async function attachSessionStats(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: SupabaseClient<any>,
  sessions: {
    id: string;
    title: string;
    code: string;
    status: "draft" | "active" | "ended";
    exchange_id: string | null;
    anonymous: boolean;
    slides: unknown;
    created_at: string;
    updated_at: string;
  }[],
): Promise<SessionWithStats[]> {
  if (!sessions.length) return [];

  const { data: responses } = await supabase
    .from("live_responses")
    .select("session_id, participant_name")
    .in(
      "session_id",
      sessions.map((s) => s.id),
    );

  const participants = new Map<string, Set<string>>();
  const counts = new Map<string, number>();
  for (const r of responses ?? []) {
    counts.set(r.session_id, (counts.get(r.session_id) ?? 0) + 1);
    if (!participants.has(r.session_id)) participants.set(r.session_id, new Set());
    participants.get(r.session_id)!.add(r.participant_name);
  }

  return sessions.map((s) => ({
    ...s,
    slideCount: ((s.slides as unknown as Slide[]) ?? []).length,
    participantCount: participants.get(s.id)?.size ?? 0,
    responseCount: counts.get(s.id) ?? 0,
  }));
}
