import Link from "next/link";
import { requireActiveMembership, getUser } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";

export default async function MySchedulePage() {
  const membership = await requireActiveMembership();
  const user = await getUser();
  const supabase = await createClient();

  const { data: me } = await supabase
    .from("org_members")
    .select("id")
    .eq("org_id", membership.orgId)
    .eq("user_id", user!.id)
    .maybeSingle();

  const { data: assignments } = me
    ? await supabase
        .from("activity_staff")
        .select(
          "activity_id, activities(id, title, description, location, start_time, end_time, exchange_id, day_id, days(date, day_number, label), exchanges(name))",
        )
        .eq("org_member_id", me.id)
    : { data: [] as never[] };

  type Row = {
    activityId: string;
    title: string;
    description: string | null;
    location: string | null;
    startTime: string;
    endTime: string | null;
    exchangeId: string;
    exchangeName: string;
    date: string;
    dayLabel: string;
  };

  const rows: Row[] = (assignments ?? [])
    .map((a) => {
      const act = a.activities as unknown as {
        id: string;
        title: string;
        description: string | null;
        location: string | null;
        start_time: string;
        end_time: string | null;
        exchange_id: string;
        days: { date: string; day_number: number; label: string | null } | null;
        exchanges: { name: string } | null;
      } | null;
      if (!act) return null;
      return {
        activityId: act.id,
        title: act.title,
        description: act.description,
        location: act.location,
        startTime: act.start_time,
        endTime: act.end_time,
        exchangeId: act.exchange_id,
        exchangeName: act.exchanges?.name ?? "?",
        date: act.days?.date ?? "",
        dayLabel: act.days?.label ?? (act.days ? `Day ${act.days.day_number}` : ""),
      };
    })
    .filter((r): r is Row => r !== null)
    .sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-bold">My Schedule</h1>
          <p className="el-muted text-sm">Every activity you&apos;re assigned to, across every exchange.</p>
        </div>
        {rows.length > 0 && (
          <Link href="/print/my-schedule" target="_blank" className="el-btn-outline">
            Print my schedule
          </Link>
        )}
      </div>

      {!rows.length ? (
        <div className="el-card p-8 text-center">
          <p className="el-muted text-sm">No activities assigned to you yet.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {rows.map((r) => (
            <div key={r.activityId} className="el-card p-4">
              <p className="text-xs font-bold uppercase tracking-wide" style={{ color: "var(--accent2)" }}>
                {r.exchangeName} · {r.dayLabel} ({r.date})
              </p>
              <p className="mt-1 font-semibold">{r.title}</p>
              <p className="el-muted mt-0.5 text-sm">
                {r.startTime.slice(0, 5)}
                {r.endTime ? `–${r.endTime.slice(0, 5)}` : ""}
                {r.location ? ` · ${r.location}` : ""}
              </p>
              {r.description && <p className="el-muted mt-2 text-sm">{r.description}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
