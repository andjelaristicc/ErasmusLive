import { getGuardianConsentPreview } from "@/lib/actions/applications";
import { GuardianConfirmView } from "@/components/applications/guardian-confirm-view";

export default async function GuardianConfirmPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const application = await getGuardianConsentPreview(token);

  if (!application) {
    return (
      <div className="el-card" style={{ maxWidth: 480, margin: "3rem auto", textAlign: "center", padding: "2rem" }}>
        <h2>Link not found</h2>
        <p className="el-muted">This confirmation link is invalid or has already been used.</p>
      </div>
    );
  }

  return (
    <GuardianConfirmView
      token={token}
      applicantName={application.applicant_name ?? ""}
      alreadyConfirmed={application.status !== "pending_guardian_confirmation"}
    />
  );
}
