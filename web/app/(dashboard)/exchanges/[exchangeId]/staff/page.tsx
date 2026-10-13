import Link from "next/link";
import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { AssignStaffForm } from "@/components/exchanges/assign-staff-form";
import { AssignedStaffRow } from "@/components/exchanges/assigned-staff-row";
import type { ExchangeStaffRole } from "@/lib/actions/exchange-staff";

export default async function ExchangeStaffPage({
  params,
}: {
  params: Promise<{ exchangeId: string }>;
}) {
  const { exchangeId } = await params;
  const membership = await requireActiveMembership();
  const supabase = await createClient();

  const [{ data: assignments }, { data: orgMembers }] = await Promise.all([
    supabase
      .from("exchange_staff")
      .select("org_member_id, role, org_members(email, full_name, role)")
      .eq("exchange_id", exchangeId),
    supabase
      .from("org_members")
      .select("id, email, full_name, role")
      .eq("org_id", membership.orgId)
      .eq("status", "active")
      .order("email", { ascending: true }),
  ]);

  const assignedIds = new Set((assignments ?? []).map((a) => a.org_member_id));
  const availableMembers = (orgMembers ?? []).filter((m) => !assignedIds.has(m.id));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="el-muted max-w-xl text-sm">
          Who works this exchange, and in what role here (Team leader, Facilitator, Logistics,
          Support). This is separate from their organization-wide role, and only people assigned
          here show up as assignable staff on the Schedule tab.
        </p>
        {!!assignments?.length && (
          <Link href={`/print/exchanges/${exchangeId}/staff`} target="_blank" className="el-btn-outline" style={{ padding: ".4rem .85rem", fontSize: ".8rem" }}>
            Print staff roster
          </Link>
        )}
      </div>

      {!assignments?.length ? (
        <div className="el-card p-6 text-center">
          <p className="el-muted text-sm">No staff assigned yet. Pick from your organization below.</p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {assignments.map((a) => {
            const member = a.org_members as unknown as { email: string | null; full_name: string | null; role: string } | null;
            return (
              <AssignedStaffRow
                key={a.org_member_id}
                exchangeId={exchangeId}
                orgMemberId={a.org_member_id}
                name={member?.full_name || member?.email || "?"}
                role={a.role as ExchangeStaffRole}
              />
            );
          })}
        </div>
      )}

      <div className="el-card p-4">
        <h2 className="mb-3 text-sm font-semibold">Assign staff to this exchange</h2>
        <AssignStaffForm exchangeId={exchangeId} availableMembers={availableMembers} />
      </div>
    </div>
  );
}
