import Link from "next/link";
import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { NewSessionForm } from "@/components/live/new-session-form";
import { SessionListControls } from "@/components/live/session-list-controls";
import { attachSessionStats } from "@/lib/live/session-stats";

export default async function ExchangeLiveToolsPage({
  params,
}: {
  params: Promise<{ exchangeId: string }>;
}) {
  const { exchangeId } = await params;
  await requireActiveMembership();
  const supabase = await createClient();

  const { data: sessions } = await supabase
    .from("live_sessions")
    .select("id, title, code, status, exchange_id, anonymous, slides, created_at, updated_at")
    .eq("exchange_id", exchangeId)
    .order("updated_at", { ascending: false });

  const withStats = await attachSessionStats(supabase, sessions ?? []);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="el-muted text-sm">Live polling/quiz sessions created for this exchange only.</p>
        <Link href="/live" className="el-btn-outline" style={{ padding: ".4rem .85rem", fontSize: ".8rem" }}>
          View all sessions (every exchange) →
        </Link>
      </div>
      <div>
        <NewSessionForm exchangeId={exchangeId} />
      </div>
      <SessionListControls sessions={withStats} />
    </div>
  );
}
