import Link from "next/link";
import { notFound } from "next/navigation";
import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { SlideBuilder } from "@/components/live/slide-builder";
import { AnonymousToggle } from "@/components/live/anonymous-toggle";
import type { Slide } from "@/lib/live/types";

export default async function BuildSessionPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  await requireActiveMembership();
  const supabase = await createClient();

  const { data: session } = await supabase
    .from("live_sessions")
    .select("id, title, code, slides, anonymous, exchange_id")
    .eq("id", sessionId)
    .maybeSingle();

  if (!session) notFound();

  return (
    <div style={{ margin: "-1.5rem", height: "calc(100% + 3rem)", display: "flex", flexDirection: "column" }}>
      <div className="builder-header" style={{ borderRadius: 0, flexShrink: 0 }}>
        <Link href={session.exchange_id ? `/exchanges/${session.exchange_id}/live` : "/live"} className="btn btn-outline btn-sm">
          ← Sessions
        </Link>
        <div style={{ display: "flex", flexDirection: "column", gap: ".1rem", minWidth: 0 }}>
          <h2 style={{ fontSize: "1rem", fontWeight: 700 }}>{session.title}</h2>
          <span className="session-code" style={{ padding: "0 .5rem" }}>
            {session.code}
          </span>
        </div>
        <div className="ml-auto">
          <AnonymousToggle sessionId={session.id} initial={session.anonymous} />
        </div>
      </div>

      <SlideBuilder sessionId={session.id} initialSlides={(session.slides as unknown as Slide[]) ?? []} />
    </div>
  );
}
