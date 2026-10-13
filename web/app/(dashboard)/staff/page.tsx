import Link from "next/link";
import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { InviteForm } from "@/components/settings/invite-form";

export default async function StaffPage() {
  const membership = await requireActiveMembership();
  const supabase = await createClient();
  const canManage = membership.role === "owner" || membership.role === "admin";

  const { data: members } = await supabase
    .from("org_members")
    .select("id, email, invited_email, full_name, role, status, phone, dietary_restrictions, allergies")
    .eq("org_id", membership.orgId)
    .neq("status", "removed")
    .order("created_at", { ascending: true });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold">Staff</h1>
          <p className="el-muted max-w-xl text-sm">
            Everyone with access to {membership.orgName}: invite people here, and manage their
            org-wide role and profile. To decide who works a specific exchange and in what role,
            use that exchange&apos;s own Staff tab.
          </p>
        </div>
        {!!members?.length && (
          <Link href="/print/staff" target="_blank" className="el-btn-outline">
            Print staff list
          </Link>
        )}
      </div>

      {!members?.length ? (
        <div className="el-card p-8 text-center">
          <p className="el-muted text-sm">No staff yet.</p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {members.map((m) => (
            <Link key={m.id} href={`/staff/${m.id}`} className="el-card flex items-center justify-between gap-3 p-4 transition hover:bg-[var(--card2)]">
              <div className="min-w-0">
                <p className="truncate font-medium">{m.full_name || m.email || m.invited_email}</p>
                <p className="el-muted truncate text-sm">{m.email ?? m.invited_email}</p>
              </div>
              <span
                className="shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold capitalize"
                style={{ background: "var(--bg4)", color: "var(--accent2)" }}
              >
                {m.status === "pending" ? "Invited" : m.role}
              </span>
            </Link>
          ))}
        </div>
      )}

      {canManage && (
        <div className="el-card p-4">
          <h2 className="mb-3 text-sm font-semibold">Invite someone</h2>
          <InviteForm />
        </div>
      )}
    </div>
  );
}
