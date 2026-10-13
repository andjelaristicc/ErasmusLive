import { notFound } from "next/navigation";
import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { PrintButton } from "@/components/print/print-button";

export default async function PrintStaffSchedulePage({
  params,
}: {
  params: Promise<{ memberId: string }>;
}) {
  const { memberId } = await params;
  const membership = await requireActiveMembership();
  const supabase = await createClient();

  const { data: member } = await supabase
    .from("org_members")
    .select("full_name, email, invited_email")
    .eq("id", memberId)
    .eq("org_id", membership.orgId)
    .maybeSingle();
  if (!member) notFound();

  const { data: assignments } = await supabase
    .from("activity_staff")
    .select(
      "activities(title, location, start_time, end_time, exchanges(name), days(date, day_number, label))",
    )
    .eq("org_member_id", memberId);

  type Row = { exchangeName: string; date: string; dayLabel: string; title: string; location: string | null; startTime: string; endTime: string | null };

  const rows: Row[] = (assignments ?? [])
    .map((a) => {
      const act = a.activities as unknown as {
        title: string;
        location: string | null;
        start_time: string;
        end_time: string | null;
        exchanges: { name: string } | null;
        days: { date: string; day_number: number; label: string | null } | null;
      } | null;
      if (!act) return null;
      return {
        exchangeName: act.exchanges?.name ?? "?",
        date: act.days?.date ?? "",
        dayLabel: act.days?.label ?? (act.days ? `Day ${act.days.day_number}` : ""),
        title: act.title,
        location: act.location,
        startTime: act.start_time,
        endTime: act.end_time,
      };
    })
    .filter((r): r is Row => r !== null)
    .sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime));

  const name = member.full_name || member.email || member.invited_email || "?";

  return (
    <div>
      <div className="no-print mb-6 flex justify-end">
        <PrintButton />
      </div>

      <div className="mb-8 border-b border-black pb-4">
        <p className="text-sm text-gray-500">{membership.orgName}</p>
        <h1 className="text-2xl font-bold">{name} — Schedule</h1>
        <p className="text-sm text-gray-600">
          {rows.length} activit{rows.length !== 1 ? "ies" : "y"}, generated {new Date().toLocaleDateString()}.
        </p>
      </div>

      {!rows.length ? (
        <p className="text-sm text-gray-500">No activities assigned.</p>
      ) : (
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-black text-left">
              <th className="py-2 pr-3 font-semibold">Exchange</th>
              <th className="py-2 pr-3 font-semibold">Day</th>
              <th className="py-2 pr-3 font-semibold">Time</th>
              <th className="py-2 pr-3 font-semibold">Activity</th>
              <th className="py-2 font-semibold">Location</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-b border-gray-300 align-top break-inside-avoid">
                <td className="py-2 pr-3">{r.exchangeName}</td>
                <td className="py-2 pr-3 whitespace-nowrap">
                  {r.dayLabel} ({r.date})
                </td>
                <td className="py-2 pr-3 whitespace-nowrap">
                  {r.startTime.slice(0, 5)}
                  {r.endTime ? `–${r.endTime.slice(0, 5)}` : ""}
                </td>
                <td className="py-2 pr-3 font-medium">{r.title}</td>
                <td className="py-2">{r.location ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
