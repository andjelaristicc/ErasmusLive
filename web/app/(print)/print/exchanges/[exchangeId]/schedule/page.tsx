import { notFound } from "next/navigation";
import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { PrintButton } from "@/components/print/print-button";

export default async function PrintFullSchedulePage({
  params,
}: {
  params: Promise<{ exchangeId: string }>;
}) {
  const { exchangeId } = await params;
  const membership = await requireActiveMembership();
  const supabase = await createClient();

  const [{ data: exchange }, { data: days }] = await Promise.all([
    supabase.from("exchanges").select("name").eq("id", exchangeId).maybeSingle(),
    supabase
      .from("days")
      .select("id, date, day_number, label")
      .eq("exchange_id", exchangeId)
      .order("day_number", { ascending: true }),
  ]);
  if (!exchange) notFound();

  const { data: activities } = await supabase
    .from("activities")
    .select("id, day_id, title, description, location, start_time, end_time")
    .eq("exchange_id", exchangeId)
    .order("start_time", { ascending: true });

  const activityIds = (activities ?? []).map((a) => a.id);
  const { data: staffLinks } = activityIds.length
    ? await supabase
        .from("activity_staff")
        .select("activity_id, org_members(full_name, email)")
        .in("activity_id", activityIds)
    : { data: [] as { activity_id: string; org_members: { full_name: string | null; email: string | null } | null }[] };

  const staffFor = (activityId: string) =>
    (staffLinks ?? [])
      .filter((s) => s.activity_id === activityId)
      .map((s) => {
        const m = s.org_members as unknown as { full_name: string | null; email: string | null } | null;
        return m?.full_name || m?.email;
      })
      .filter(Boolean)
      .join(", ");

  return (
    <div>
      <div className="no-print mb-6 flex justify-end">
        <PrintButton />
      </div>

      <div className="mb-8 border-b border-black pb-4">
        <p className="text-sm text-gray-500">{membership.orgName}</p>
        <h1 className="text-2xl font-bold">{exchange.name} — Full schedule</h1>
      </div>

      {!days?.length ? (
        <p className="text-sm text-gray-500">No schedule yet.</p>
      ) : (
        days.map((day) => {
          const dayActivities = (activities ?? []).filter((a) => a.day_id === day.id);
          return (
            <div key={day.id} className="mb-8 break-inside-avoid">
              <h2 className="mb-2 text-lg font-bold">
                {day.label ?? `Day ${day.day_number}`} — {day.date}
              </h2>
              {!dayActivities.length ? (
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
                    {dayActivities.map((a) => (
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
        })
      )}
    </div>
  );
}
