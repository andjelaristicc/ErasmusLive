import Link from "next/link";
import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";

const STATUS_COLOR: Record<string, string> = {
  draft: "var(--text3)",
  active: "var(--accent3)",
  completed: "var(--accent2)",
  archived: "var(--text3)",
};

export default async function DashboardPage() {
  const membership = await requireActiveMembership();
  const supabase = await createClient();

  const { data: exchanges } = await supabase
    .from("exchanges")
    .select("id, name, location, country, start_date, end_date, status")
    .eq("org_id", membership.orgId)
    .neq("status", "archived")
    .order("start_date", { ascending: true });

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-lg font-bold">Exchanges</h1>
        <Link href="/exchanges/new" className="el-btn">
          New exchange
        </Link>
      </div>

      {!exchanges?.length ? (
        <p className="el-muted">No exchanges yet. Create your first one to get started.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {exchanges.map((ex) => (
            <Link
              key={ex.id}
              href={`/exchanges/${ex.id}`}
              className="el-card flex items-center justify-between p-4 transition hover:bg-[var(--card2)]"
            >
              <div>
                <p className="font-semibold text-[var(--text)]">{ex.name}</p>
                <p className="el-muted">
                  {[ex.location, ex.country].filter(Boolean).join(", ") || "No location set"} ·{" "}
                  {ex.start_date} – {ex.end_date}
                </p>
              </div>
              <span
                className="text-xs font-semibold capitalize"
                style={{ color: STATUS_COLOR[ex.status] }}
              >
                {ex.status}
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
