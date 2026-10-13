import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { ResultsView, type ResultSession } from "@/components/live/results-view";
import type { Slide } from "@/lib/live/types";
import type { LiveResponse } from "@/lib/live/render";

export default async function ResultsPage() {
  const membership = await requireActiveMembership();
  const supabase = await createClient();

  const { data: sessions } = await supabase
    .from("live_sessions")
    .select("id, title, code, status, exchange_id, anonymous, slides, created_at, updated_at")
    .eq("org_id", membership.orgId)
    .order("updated_at", { ascending: false });

  const sessionIds = (sessions ?? []).map((s) => s.id);
  type ResponseRow = {
    session_id: string;
    slide_index: number;
    participant_name: string;
    value: unknown;
    points: number | null;
    created_at: string;
  };
  let responses: ResponseRow[] = [];
  if (sessionIds.length) {
    const { data } = await supabase
      .from("live_responses")
      .select("session_id, slide_index, participant_name, value, points, created_at")
      .in("session_id", sessionIds)
      .order("created_at", { ascending: true });
    responses = data ?? [];
  }

  const bySession = new Map<string, ResponseRow[]>();
  for (const r of responses) {
    if (!bySession.has(r.session_id)) bySession.set(r.session_id, []);
    bySession.get(r.session_id)!.push(r);
  }

  const resultSessions: ResultSession[] = (sessions ?? []).map((s) => {
    const sessionResponses = bySession.get(s.id) ?? [];
    const responsesBySlide: Record<number, LiveResponse[]> = {};
    for (const r of sessionResponses) {
      (responsesBySlide[r.slide_index] ??= []).push({
        participant_name: r.participant_name,
        value: r.value as unknown as string,
        points: r.points,
      });
    }
    const scores = new Map<string, number>();
    for (const r of sessionResponses) {
      if (r.points) scores.set(r.participant_name, (scores.get(r.participant_name) ?? 0) + r.points);
    }
    return {
      id: s.id,
      title: s.title,
      code: s.code,
      status: s.status as "draft" | "active" | "ended",
      exchangeId: s.exchange_id,
      anonymous: s.anonymous,
      createdAt: s.created_at,
      updatedAt: s.updated_at,
      slides: (s.slides as unknown as Slide[]) ?? [],
      responsesBySlide,
      participantCount: new Set(sessionResponses.map((r) => r.participant_name)).size,
      responseCount: sessionResponses.length,
      leaderboard: [...scores.entries()].sort((a, b) => b[1] - a[1]),
    };
  });

  return <ResultsView sessions={resultSessions} />;
}
