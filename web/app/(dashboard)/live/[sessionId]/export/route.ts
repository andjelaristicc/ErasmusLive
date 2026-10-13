import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { toCsv } from "@/lib/utils/csv";
import { displayName } from "@/lib/live/render";
import type { Slide } from "@/lib/live/types";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ sessionId: string }> },
) {
  const { sessionId } = await params;
  await requireActiveMembership();
  const supabase = await createClient();

  const { data: session } = await supabase
    .from("live_sessions")
    .select("code, title, slides, anonymous")
    .eq("id", sessionId)
    .maybeSingle();

  if (!session) return new Response("Not found", { status: 404 });

  const { data: responses } = await supabase
    .from("live_responses")
    .select("slide_index, participant_name, value, points, created_at")
    .eq("session_id", sessionId)
    .order("created_at", { ascending: true });

  const slides = (session.slides as unknown as Slide[]) ?? [];
  const format = new URL(request.url).searchParams.get("format") ?? "csv";

  if (format === "json") {
    const json = JSON.stringify(
      {
        exported: new Date().toISOString(),
        platform: "ErasmusLive",
        session: { code: session.code, title: session.title },
        responses: (responses ?? []).map((r) => ({
          ...r,
          participant_name: displayName(r.participant_name, session.anonymous),
        })),
      },
      null,
      2,
    );
    return new Response(json, {
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="${session.code}-results.json"`,
      },
    });
  }

  const rows = (responses ?? []).map((r) => {
    const slide = slides[r.slide_index];
    return {
      SessionCode: session.code,
      SessionName: session.title,
      Slide: r.slide_index + 1,
      Type: slide?.type ?? "",
      Question: slide?.question ?? "",
      Name: displayName(r.participant_name, session.anonymous),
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
      "Content-Disposition": `attachment; filename="${session.code}-results.csv"`,
    },
  });
}
