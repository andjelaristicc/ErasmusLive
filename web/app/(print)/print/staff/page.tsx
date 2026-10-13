import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { PrintButton } from "@/components/print/print-button";

export default async function PrintStaffPage() {
  const membership = await requireActiveMembership();
  const supabase = await createClient();

  const { data: members } = await supabase
    .from("org_members")
    .select("full_name, email, invited_email, role, phone, dietary_restrictions, allergies")
    .eq("org_id", membership.orgId)
    .neq("status", "removed")
    .order("full_name", { ascending: true });

  return (
    <div>
      <div className="no-print mb-6 flex justify-end">
        <PrintButton />
      </div>

      <div className="mb-8 border-b border-black pb-4">
        <p className="text-sm text-gray-500">{membership.orgName}</p>
        <h1 className="text-2xl font-bold">Staff directory</h1>
        <p className="text-sm text-gray-600">
          {members?.length ?? 0} staff member{(members?.length ?? 0) !== 1 ? "s" : ""}, generated{" "}
          {new Date().toLocaleDateString()}.
        </p>
      </div>

      {!members?.length ? (
        <p className="text-sm text-gray-500">No staff yet.</p>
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
            {members.map((m, i) => (
              <tr key={i} className="border-b border-gray-300 align-top break-inside-avoid">
                <td className="py-2 pr-3 font-medium">{m.full_name || m.email || m.invited_email}</td>
                <td className="py-2 pr-3 capitalize">{m.role}</td>
                <td className="py-2 pr-3">
                  {m.email ?? m.invited_email}
                  {m.phone ? `, ${m.phone}` : ""}
                </td>
                <td className="py-2 pr-3">{m.dietary_restrictions ?? "—"}</td>
                <td className="py-2">{m.allergies ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
