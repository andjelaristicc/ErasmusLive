import { notFound } from "next/navigation";
import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { PrintButton } from "@/components/print/print-button";

const ROLE_LABELS: Record<string, string> = {
  team_leader: "Team leader",
  facilitator: "Facilitator",
  logistics: "Logistics",
  support: "Support",
  other: "Other",
};

export default async function PrintExchangeStaffPage({
  params,
}: {
  params: Promise<{ exchangeId: string }>;
}) {
  const { exchangeId } = await params;
  const membership = await requireActiveMembership();
  const supabase = await createClient();

  const { data: exchange } = await supabase
    .from("exchanges")
    .select("name")
    .eq("id", exchangeId)
    .maybeSingle();
  if (!exchange) notFound();

  const { data: assignments } = await supabase
    .from("exchange_staff")
    .select("role, org_members(full_name, email, phone, dietary_restrictions, allergies)")
    .eq("exchange_id", exchangeId);

  type Row = { name: string; role: string; contact: string; dietary: string; allergies: string };
  const rows: Row[] = (assignments ?? []).map((a) => {
    const m = a.org_members as unknown as {
      full_name: string | null;
      email: string | null;
      phone: string | null;
      dietary_restrictions: string | null;
      allergies: string | null;
    } | null;
    return {
      name: m?.full_name || m?.email || "?",
      role: ROLE_LABELS[a.role] ?? a.role,
      contact: [m?.email, m?.phone].filter(Boolean).join(", ") || "—",
      dietary: m?.dietary_restrictions ?? "—",
      allergies: m?.allergies ?? "—",
    };
  });

  return (
    <div>
      <div className="no-print mb-6 flex justify-end">
        <PrintButton />
      </div>

      <div className="mb-8 border-b border-black pb-4">
        <p className="text-sm text-gray-500">{membership.orgName}</p>
        <h1 className="text-2xl font-bold">{exchange.name} — Staff</h1>
        <p className="text-sm text-gray-600">
          {rows.length} staff member{rows.length !== 1 ? "s" : ""}, generated {new Date().toLocaleDateString()}.
        </p>
      </div>

      {!rows.length ? (
        <p className="text-sm text-gray-500">No staff assigned yet.</p>
      ) : (
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-black text-left">
              <th className="py-2 pr-3 font-semibold">Name</th>
              <th className="py-2 pr-3 font-semibold">Role</th>
              <th className="py-2 pr-3 font-semibold">Contact</th>
              <th className="py-2 pr-3 font-semibold">Dietary</th>
              <th className="py-2 font-semibold">Allergies</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-b border-gray-300 align-top break-inside-avoid">
                <td className="py-2 pr-3 font-medium">{r.name}</td>
                <td className="py-2 pr-3">{r.role}</td>
                <td className="py-2 pr-3">{r.contact}</td>
                <td className="py-2 pr-3">{r.dietary}</td>
                <td className="py-2">{r.allergies}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
