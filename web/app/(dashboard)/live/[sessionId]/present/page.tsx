import { notFound } from "next/navigation";
import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { PresenterView } from "@/components/live/presenter-view";
import type { Slide } from "@/lib/live/types";

export default async function PresentSessionPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  await requireActiveMembership();
  const supabase = await createClient();

  const { data: session } = await supabase
    .from("live_sessions")
    .select("id, title, code, slides, current_slide_index, accepting_answers, status, anonymous, exchange_id")
    .eq("id", sessionId)
    .maybeSingle();

  if (!session) notFound();

  return (
    <PresenterView
      sessionId={session.id}
      code={session.code}
      title={session.title}
      slides={(session.slides as Slide[]) ?? []}
      initialSlideIndex={session.current_slide_index}
      initialAccepting={session.accepting_answers}
      initialStatus={session.status}
      anonymous={session.anonymous}
      backHref={session.exchange_id ? `/exchanges/${session.exchange_id}/live` : "/live"}
    />
  );
}
