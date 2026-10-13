import Link from "next/link";
import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { NewSessionForm } from "@/components/live/new-session-form";
import { SessionListControls } from "@/components/live/session-list-controls";
import { attachSessionStats } from "@/lib/live/session-stats";

export default async function LiveToolsPage() {
  const membership = await requireActiveMembership();
  const supabase = await createClient();

  const [{ data: sessions }, { data: exchanges }] = await Promise.all([
    supabase
      .from("live_sessions")
      .select("id, title, code, status, exchange_id, anonymous, slides, created_at, updated_at")
      .eq("org_id", membership.orgId)
      .order("updated_at", { ascending: false }),
    supabase
      .from("exchanges")
      .select("id, name")
      .eq("org_id", membership.orgId)
      .neq("status", "archived")
      .order("name", { ascending: true }),
  ]);

  const withStats = await attachSessionStats(supabase, sessions ?? []);
  const exchangeList = exchanges ?? [];
  const exchangeNameById = new Map(exchangeList.map((ex) => [ex.id, ex.name]));

  return (
    <div style={{ margin: "-1.5rem" }}>
      <div className="sessions-header">
        <h2>All Live Sessions</h2>
        <Link href="/live/results" className="btn btn-outline btn-sm" style={{ marginLeft: "auto" }}>
          📊 Results
        </Link>
      </div>
      <div className="sessions-body">
        <div className="sessions-inner">
          <p style={{ fontSize: ".82rem", color: "var(--text3)", marginBottom: "1rem" }}>
            Every live session across your organization, whichever exchange (or none) it belongs
            to. To manage only one exchange&apos;s sessions, open that exchange and use its own
            Live Tools tab instead.
          </p>
          <div style={{ marginBottom: "1.5rem" }}>
            <NewSessionForm exchangeId={null} exchanges={exchangeList} />
          </div>
          <SessionListControls sessions={withStats} exchangeNameById={exchangeNameById} />
        </div>
      </div>
    </div>
  );
}
