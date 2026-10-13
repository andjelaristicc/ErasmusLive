import Link from "next/link";
import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { ScheduleGrid, type GridActivity } from "@/components/schedule/schedule-grid";
import { fetchExchangeStaffOptions } from "@/lib/exchange-staff";

export default async function ExchangeOverviewPage({
  params,
}: {
  params: Promise<{ exchangeId: string }>;
}) {
  const { exchangeId } = await params;
  await requireActiveMembership();
  const supabase = await createClient();

  const [
    { count: participantCount },
    { count: roomCount },
    { count: assignedCount },
    { count: activityCount },
    { count: fileCount },
    { count: staffCount },
    { data: days },
  ] = await Promise.all([
    supabase.from("participants").select("id", { count: "exact", head: true }).eq("exchange_id", exchangeId),
    supabase.from("rooms").select("id", { count: "exact", head: true }).eq("exchange_id", exchangeId),
    supabase
      .from("room_assignments")
      .select("participant_id", { count: "exact", head: true })
      .eq("exchange_id", exchangeId),
    supabase.from("activities").select("id", { count: "exact", head: true }).eq("exchange_id", exchangeId),
    supabase.from("files").select("id", { count: "exact", head: true }).eq("exchange_id", exchangeId),
    supabase.from("exchange_staff").select("id", { count: "exact", head: true }).eq("exchange_id", exchangeId),
    supabase
      .from("days")
      .select("id, date, day_number, label")
      .eq("exchange_id", exchangeId)
      .order("day_number", { ascending: true }),
  ]);

  let gridActivities: GridActivity[] = [];
  let staffOptions: { orgMemberId: string; name: string }[] = [];
  if (days?.length) {
    const [{ data: activities }, fetchedStaff] = await Promise.all([
      supabase
        .from("activities")
        .select("id, day_id, title, description, location, start_time, end_time")
        .eq("exchange_id", exchangeId)
        .order("start_time", { ascending: true }),
      fetchExchangeStaffOptions(supabase, exchangeId),
    ]);

    const activityIds = (activities ?? []).map((a) => a.id);
    const { data: staffLinks } = activityIds.length
      ? await supabase.from("activity_staff").select("activity_id, org_member_id").in("activity_id", activityIds)
      : { data: [] as { activity_id: string; org_member_id: string }[] };

    staffOptions = fetchedStaff;
    const staffNameById = new Map(staffOptions.map((s) => [s.orgMemberId, s.name]));

    gridActivities = (activities ?? []).map((a) => ({
      id: a.id,
      dayId: a.day_id,
      title: a.title,
      description: a.description,
      location: a.location,
      startTime: a.start_time,
      endTime: a.end_time,
      staff: (staffLinks ?? [])
        .filter((s) => s.activity_id === a.id)
        .map((s) => ({ orgMemberId: s.org_member_id, name: staffNameById.get(s.org_member_id) ?? "?" })),
    }));
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <SummaryLink
          href={`/exchanges/${exchangeId}/participants`}
          label="Participants"
          value={participantCount ?? 0}
        />
        <SummaryLink
          href={`/exchanges/${exchangeId}/rooms`}
          label="Rooms assigned"
          value={`${assignedCount ?? 0} / ${participantCount ?? 0}`}
          sub={roomCount ? `${roomCount} room${roomCount !== 1 ? "s" : ""}` : "No rooms yet"}
        />
        <SummaryLink
          href={`/exchanges/${exchangeId}/schedule`}
          label="Activities"
          value={activityCount ?? 0}
          sub={days?.length ? `${days.length} day${days.length !== 1 ? "s" : ""}` : "No schedule yet"}
        />
        <SummaryLink href={`/exchanges/${exchangeId}/files`} label="Files" value={fileCount ?? 0} />
        <SummaryLink href={`/exchanges/${exchangeId}/staff`} label="Staff assigned" value={staffCount ?? 0} />
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold">Schedule</h2>
            <p className="el-muted text-xs">
              Read-only here — manage activities and staff from the Schedule tab.
            </p>
          </div>
          <Link href={`/exchanges/${exchangeId}/schedule`} className="el-btn-outline" style={{ padding: ".45rem 1rem", fontSize: ".82rem" }}>
            Open schedule →
          </Link>
        </div>
        {days?.length ? (
          <ScheduleGrid
            exchangeId={exchangeId}
            days={days}
            activities={gridActivities}
            staff={staffOptions}
            canEdit={false}
            readOnly
          />
        ) : (
          <div className="el-card p-6 text-center">
            <p className="el-muted text-sm">No schedule yet.</p>
          </div>
        )}
      </div>
    </div>
  );
}

function SummaryLink({
  href,
  label,
  value,
  sub,
}: {
  href: string;
  label: string;
  value: number | string;
  sub?: string;
}) {
  return (
    <Link href={href} className="el-card flex flex-col gap-0.5 p-4 transition hover:bg-[var(--card2)]">
      <p className="text-xl font-bold leading-tight tracking-tight">{value}</p>
      <p className="el-muted text-xs">{label}</p>
      {sub && <p className="el-muted text-[11px] opacity-70">{sub}</p>}
    </Link>
  );
}
