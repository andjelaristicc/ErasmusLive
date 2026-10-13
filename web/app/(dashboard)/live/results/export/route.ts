import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { toCsv } from "@/lib/utils/csv";
import { displayName } from "@/lib/live/render";
import type { Slide } from "@/lib/live/types";

export async function GET(request: Request) {
  const membership = await requireActiveMembership();
  const supabase = await createClient();

  const url = new URL(request.url);
  const idsParam = url.searchParams.get("ids");
  const format = url.searchParams.get("format") ?? "csv";

  let query = supabase
    .from("live_sessions")
    .select("id, code, title, slides, anonymous")
    .eq("org_id", membership.orgId);
  if (idsParam) query = query.in("id", idsParam.split(","));
  const { data: sessions } = await query;

  if (!sessions || !sessions.length) return new Response("No sessions found", { status: 404 });

  const { data: responses } = await supabase
    .from("live_responses")
    .select("session_id, slide_index, participant_name, value, points, created_at")
    .in(
      "session_id",
      sessions.map((s) => s.id),
    )
    .order("created_at", { ascending: true });

  const sessionById = new Map(sessions.map((s) => [s.id, s]));

  if (format === "json") {
    const grouped: Record<string, unknown[]> = {};
    for (const r of responses ?? []) {
      const session = sessionById.get(r.session_id);
      (grouped[r.session_id] ??= []).push({ ...r, participant_name: displayName(r.participant_name, !!session?.anonymous) });
    }
    const json = JSON.stringify(
      {
        exported: new Date().toISOString(),
        platform: "ErasmusLive",
        sessions: sessions.map((s) => ({
          code: s.code,
          title: s.title,
          responses: grouped[s.id] ?? [],
        })),
      },
      null,
      2,
    );
    return new Response(json, {
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="erasmuslive-results.json"`,
      },
    });
  }

  const rows = (responses ?? []).map((r) => {
    const session = sessionById.get(r.session_id);
    const slides = (session?.slides as unknown as Slide[]) ?? [];
    const slide = slides[r.slide_index];
    return {
      SessionCode: session?.code ?? "",
      SessionName: session?.title ?? "",
      Slide: r.slide_index + 1,
      Type: slide?.type ?? "",
      Question: slide?.question ?? "",
      Name: displayName(r.participant_name, !!session?.anonymous),
      Answer: String(r.value ?? ""),
      Points: r.points ?? "",
      Timestamp: r.created_at,
    };
  });

  const csv = toCsv(rows, [
    { key: "SessionCode", label: "SessionCode" },
    { key: "SessionName", label: "SessionName" },
    { key: "Slide", label: "Slide" },
    { key: "Type", label: "Type" },
    { key: "Question", label: "Question" },
    { key: "Name", label: "Name" },
    { key: "Answer", label: "Answer" },
    { key: "Points", label: "Points" },
    { key: "Timestamp", label: "Timestamp" },
  ]);

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="erasmuslive-results.csv"`,
    },
  });
}
