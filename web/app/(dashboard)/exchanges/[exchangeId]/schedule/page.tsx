import Link from "next/link";
import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { GenerateScheduleButton } from "@/components/schedule/generate-schedule-button";
import { ScheduleGrid, type GridActivity } from "@/components/schedule/schedule-grid";
import { fetchExchangeStaffOptions } from "@/lib/exchange-staff";

export default async function SchedulePage({
  params,
}: {
  params: Promise<{ exchangeId: string }>;
}) {
  const { exchangeId } = await params;
  await requireActiveMembership();
  const supabase = await createClient();

  const { data: days } = await supabase
    .from("days")
    .select("id, date, day_number, label")
    .eq("exchange_id", exchangeId)
    .order("day_number", { ascending: true });

  if (!days?.length) {
    return (
      <div>
        <p className="el-muted mb-4">
          No schedule yet. Generate one day per date between the exchange&apos;s start and end
          dates, then add activities to each day.
        </p>
        <GenerateScheduleButton exchangeId={exchangeId} />
      </div>
    );
  }

  const [{ data: activities }, staffOptions] = await Promise.all([
    supabase
      .from("activities")
      .select("id, day_id, title, description, location, start_time, end_time")
      .eq("exchange_id", exchangeId)
      .order("start_time", { ascending: true }),
    fetchExchangeStaffOptions(supabase, exchangeId),
  ]);

  const activityIds = (activities ?? []).map((a) => a.id);
  const { data: staffLinks } = activityIds.length
    ? await supabase
        .from("activity_staff")
        .select("activity_id, org_member_id")
        .in("activity_id", activityIds)
    : { data: [] as { activity_id: string; org_member_id: string }[] };

  const staffNameById = new Map(staffOptions.map((s) => [s.orgMemberId, s.name]));

  const gridActivities: GridActivity[] = (activities ?? []).map((a) => ({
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

  return (
    <div className="flex flex-col gap-3">
      <div className="flex justify-end">
        <Link href={`/print/exchanges/${exchangeId}/schedule`} target="_blank" className="el-btn-outline" style={{ padding: ".4rem .85rem", fontSize: ".8rem" }}>
          Print full schedule
        </Link>
      </div>
      <ScheduleGrid exchangeId={exchangeId} days={days} activities={gridActivities} staff={staffOptions} canEdit />
    </div>
  );
}
