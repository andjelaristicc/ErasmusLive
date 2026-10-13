import { requireActiveMembership } from "@/lib/dal";
import { logout } from "@/lib/actions/auth";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const membership = await requireActiveMembership();

  return (
    <DashboardShell orgName={membership.orgName} role={membership.role} logoutAction={logout}>
      {children}
    </DashboardShell>
  );
}
