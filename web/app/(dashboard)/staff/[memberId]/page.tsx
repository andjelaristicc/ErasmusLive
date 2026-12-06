import Link from "next/link";
import { notFound } from "next/navigation";
import { requireActiveMembership, getUser } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { BackButton } from "@/components/ui/back-button";
import { ProfileForm } from "@/components/staff/profile-form";
import { ChangePasswordForm } from "@/components/staff/change-password-form";
import { MemberRoleSelect } from "@/components/staff/member-role-select";
import { RemoveMemberButton } from "@/components/staff/remove-member-button";
import { ExchangeAssignmentRow } from "@/components/staff/exchange-assignment-row";
import { AddExchangeAssignmentForm } from "@/components/staff/add-exchange-assignment-form";
import type { OrgRole } from "@/lib/actions/org";
import type { ExchangeStaffRole } from "@/lib/actions/exchange-staff";

export default async function StaffDetailPage({
  params,
}: {
  params: Promise<{ memberId: string }>;
}) {
  const { memberId } = await params;
  const membership = await requireActiveMembership();
  const currentUser = await getUser();
  const supabase = await createClient();
  const isManager = membership.role === "owner" || membership.role === "admin";

  const { data: member } = await supabase
    .from("org_members")
    .select("*")
    .eq("id", memberId)
    .eq("org_id", membership.orgId)
    .maybeSingle();

  if (!member) notFound();

  const isSelf = currentUser?.id === member.user_id;
  const canEditProfile = isSelf || isManager;

  const [{ data: assignments }, { data: allExchanges }] = await Promise.all([
    supabase
      .from("exchange_staff")
      .select("exchange_id, role, exchanges(name, status)")
      .eq("org_member_id", memberId),
    supabase
      .from("exchanges")
      .select("id, name")
      .eq("org_id", membership.orgId)
      .neq("status", "archived")
      .order("name", { ascending: true }),
  ]);

  const assignedExchangeIds = new Set((assignments ?? []).map((a) => a.exchange_id));
  const availableExchanges = (allExchanges ?? []).filter((ex) => !assignedExchangeIds.has(ex.id));
  const displayName = member.full_name || member.email || member.invited_email || "?";

  return (
    <div className="flex max-w-6xl flex-col gap-6">
      <BackButton label="Staff" />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-bold">{displayName}</h1>
          <p className="el-muted text-sm">{member.email ?? member.invited_email}</p>
        </div>
        {assignments && assignments.length > 0 && (
          <Link href={`/print/staff/${memberId}/schedule`} target="_blank" className="el-btn-outline">
            Print their schedule
          </Link>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_360px]">
        <div className="flex flex-col gap-6">
          <div className="el-card p-5">
            <h2 className="mb-3 text-sm font-semibold">Profile</h2>
            {canEditProfile ? (
              <ProfileForm
                orgMemberId={member.id}
                initial={{
                  full_name: member.full_name ?? "",
                  phone: member.phone ?? "",
                  nationality: member.nationality ?? "",
                  dietary_restrictions: member.dietary_restrictions ?? "",
                  allergies: member.allergies ?? "",
                  notes: member.notes ?? "",
                }}
              />
            ) : (
              <p className="el-muted text-sm">Only {displayName} or an org manager can edit this profile.</p>
            )}
          </div>

          {isSelf && (
            <div className="el-card p-5">
              <h2 className="mb-1 text-sm font-semibold">Password</h2>
              <p className="el-muted mb-3 text-xs">Only you can change your own login password.</p>
              <ChangePasswordForm />
            </div>
          )}

          <div className="el-card p-5">
            <h2 className="mb-1 text-sm font-semibold">Exchange assignments</h2>
            <p className="el-muted mb-3 text-xs">
              Their working role on each specific exchange (Team leader, Facilitator, Logistics,
              Support) — separate from the organization role below.
            </p>
            {!assignments?.length ? (
              <p className="el-muted text-sm">Not assigned to any exchange yet.</p>
            ) : (
              <div className="flex flex-col">
                {assignments.map((a) => (
                  <ExchangeAssignmentRow
                    key={a.exchange_id}
                    exchangeId={a.exchange_id}
                    exchangeName={(a.exchanges as unknown as { name: string } | null)?.name ?? "?"}
                    orgMemberId={member.id}
                    role={a.role as ExchangeStaffRole}
                  />
                ))}
              </div>
            )}
            {isManager && (
              <div className="mt-4 border-t pt-4" style={{ borderColor: "var(--border)" }}>
                <AddExchangeAssignmentForm orgMemberId={member.id} availableExchanges={availableExchanges} />
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-6">
          {isManager && (
            <div className="el-card p-5">
              <h2 className="mb-1 text-sm font-semibold">Organization role</h2>
              <p className="el-muted mb-3 text-xs">
                Controls what they can see and do across your whole organization.
              </p>
              <MemberRoleSelect orgMemberId={member.id} role={member.role as OrgRole} />
            </div>
          )}

          {isManager && member.role !== "owner" && (
            <RemoveMemberButton orgMemberId={member.id} name={displayName} />
          )}
        </div>
      </div>
    </div>
  );
}
