import Link from "next/link";
import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { InviteForm } from "@/components/settings/invite-form";
import { OrgProfileForm } from "@/components/settings/org-profile-form";

export default async function OrgSettingsPage() {
  const membership = await requireActiveMembership();
  const supabase = await createClient();

  const [{ data: members }, { data: org }] = await Promise.all([
    supabase
      .from("org_members")
      .select("id, email, invited_email, role, status")
      .eq("org_id", membership.orgId)
      .order("created_at", { ascending: true }),
    supabase
      .from("organizations")
      .select("name, location, country, contact_email, legal_controller_name, legal_controller_address")
      .eq("id", membership.orgId)
      .maybeSingle(),
  ]);

  const canManage = membership.role === "owner" || membership.role === "admin";

  return (
    <div className="flex max-w-2xl flex-col gap-8">
      <div>
        <h1 className="text-lg font-bold">{membership.orgName}</h1>
        <p className="el-muted">
          Organization profile, members and invites. For personal profiles and exchange assignments, use the{" "}
          <Link href="/staff" className="font-medium hover:underline" style={{ color: "var(--accent2)" }}>
            Staff
          </Link>{" "}
          page.
        </p>
      </div>

      <div>
        <h2 className="mb-3 text-sm font-semibold">Organization profile</h2>
        {canManage ? (
          <OrgProfileForm
            initial={{
              name: org?.name ?? membership.orgName,
              location: org?.location ?? "",
              country: org?.country ?? "",
              contact_email: org?.contact_email ?? "",
              legal_controller_name: org?.legal_controller_name ?? "",
              legal_controller_address: org?.legal_controller_address ?? "",
            }}
          />
        ) : (
          <div className="el-card flex flex-col gap-1.5 p-4 text-sm">
            <p>
              <span className="el-muted">Location:</span> {[org?.location, org?.country].filter(Boolean).join(", ") || "—"}
            </p>
            <p>
              <span className="el-muted">Contact email:</span> {org?.contact_email || "—"}
            </p>
            <p>
              <span className="el-muted">Legal controller:</span>{" "}
              {[org?.legal_controller_name, org?.legal_controller_address].filter(Boolean).join(", ") || "—"}
            </p>
            <p className="el-muted">Only owners and admins can edit these details.</p>
          </div>
        )}
      </div>

      <div className="el-card overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[var(--text3)]" style={{ borderBottom: "1px solid var(--border)" }}>
              <th className="px-4 py-3 font-medium">Email</th>
              <th className="px-4 py-3 font-medium">Role</th>
              <th className="px-4 py-3 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {members?.map((m) => (
              <tr key={m.id} style={{ borderBottom: "1px solid var(--border)" }}>
                <td className="px-4 py-3">{m.email ?? m.invited_email}</td>
                <td className="px-4 py-3 capitalize">{m.role}</td>
                <td className="px-4 py-3 capitalize">{m.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {canManage && (
        <div>
          <h2 className="mb-3 text-sm font-semibold">Invite someone</h2>
          <InviteForm />
        </div>
      )}
    </div>
  );
}
