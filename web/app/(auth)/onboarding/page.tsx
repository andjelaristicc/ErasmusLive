import { redirect } from "next/navigation";
import { requireUser, getActiveMembership } from "@/lib/dal";
import { CreateOrgForm } from "@/components/onboarding/create-org-form";

export default async function OnboardingPage() {
  await requireUser();
  const membership = await getActiveMembership();
  if (membership) redirect("/dashboard");

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-bold">Set up your organization</h1>
        <p className="el-muted mt-1">
          This is where your exchanges, participants, and schedules will live.
          Invited to join one instead? Use the invite link you were sent.
        </p>
      </div>
      <CreateOrgForm />
    </div>
  );
}
