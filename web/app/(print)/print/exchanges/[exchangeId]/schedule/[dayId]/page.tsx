import { notFound } from "next/navigation";
import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { PrintButton } from "@/components/print/print-button";

export default async function PrintSchedulePage({
  params,
}: {
  params: Promise<{ exchangeId: string; dayId: string }>;
}) {
  const { exchangeId, dayId } = await params;
  const membership = await requireActiveMembership();
  const supabase = await createClient();

  const [{ data: exchange }, { data: day }, { data: activities }] = await Promise.all([
    supabase.from("exchanges").select("name").eq("id", exchangeId).maybeSingle(),
    supabase.from("days").select("date, day_number").eq("id", dayId).maybeSingle(),
    supabase
      .from("activities")
      .select("id, title, description, location, start_time, end_time")
      .eq("day_id", dayId)
      .order("start_time", { ascending: true }),
  ]);

  if (!exchange || !day) notFound();

  const activityIds = (activities ?? []).map((a) => a.id);
  const { data: staffLinks } = activityIds.length
    ? await supabase
        .from("activity_staff")
        .select("activity_id, org_members(email)")
        .in("activity_id", activityIds)
    : { data: [] as { activity_id: string; org_members: { email: string | null } | null }[] };

  const staffFor = (activityId: string) =>
    (staffLinks ?? [])
      .filter((s) => s.activity_id === activityId)
      .map((s) => (s.org_members as unknown as { email: string | null } | null)?.email)
      .filter(Boolean)
      .join(", ");

  return (
    <div>
      <div className="no-print mb-6 flex justify-end">
        <PrintButton />
      </div>

      <div className="mb-8 border-b border-black pb-4">
        <p className="text-sm text-gray-500">{membership.orgName}</p>
        <h1 className="text-2xl font-bold">
          {exchange.name} — Day {day.day_number}
        </h1>
        <p className="text-sm text-gray-600">{day.date}</p>
      </div>

      {!activities?.length ? (
        <p className="text-sm text-gray-500">No activities scheduled for this day.</p>
      ) : (
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-black text-left">
              <th className="py-2 pr-3 font-semibold">Time</th>
              <th className="py-2 pr-3 font-semibold">Activity</th>
              <th className="py-2 pr-3 font-semibold">Location</th>
              <th className="py-2 font-semibold">Staff</th>
            </tr>
          </thead>
          <tbody>
            {activities.map((a) => (
              <tr key={a.id} className="border-b border-gray-300 align-top break-inside-avoid">
                <td className="py-2 pr-3 whitespace-nowrap">
                  {a.start_time.slice(0, 5)}
                  {a.end_time ? `–${a.end_time.slice(0, 5)}` : ""}
                </td>
                <td className="py-2 pr-3">
                  <p className="font-medium">{a.title}</p>
                  {a.description && <p className="text-gray-600">{a.description}</p>}
                </td>
                <td className="py-2 pr-3">{a.location ?? "—"}</td>
                <td className="py-2">{staffFor(a.id) || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
