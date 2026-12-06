import { getApplicationStatus } from "@/lib/actions/applications";

const STATUS_LABELS: Record<string, string> = {
  pending_guardian_confirmation: "Waiting on parent/guardian confirmation",
  submitted: "Submitted — awaiting review",
  accepted: "Accepted",
  rejected: "Not accepted",
};

// Badge color per status, matching the Transit token contract
// (.el-badge-success/-warning/-error) — purely a display mapping, the
// underlying statuses/transitions are unchanged.
const STATUS_BADGE: Record<string, string> = {
  pending_guardian_confirmation: "el-badge-warning",
  submitted: "el-badge-warning",
  accepted: "el-badge-success",
  rejected: "el-badge-error",
};

function CheckIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

function CrossIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

function SpinnerIcon() {
  return (
    <svg className="spin" width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.28" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

function StatusStep({
  title,
  meta,
  state,
}: {
  title: string;
  meta?: string;
  state: "done" | "current" | "upcoming" | "declined";
}) {
  return (
    <li className={`el-status-step is-${state}`}>
      <span className={`el-status-step-icon is-${state}`}>
        {state === "done" && <CheckIcon />}
        {state === "declined" && <CrossIcon />}
      </span>
      <div>
        <div className="el-status-step-title">{title}</div>
        {meta && <div className="el-status-step-meta">{meta}</div>}
      </div>
    </li>
  );
}

export default async function ApplicationStatusPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const application = await getApplicationStatus(token);

  if (!application) {
    return (
      <div className="el-card" style={{ maxWidth: 480, margin: "3rem auto", textAlign: "center", padding: "2rem" }}>
        <h2>Not found</h2>
        <p className="el-muted">This status link is invalid.</p>
      </div>
    );
  }

  const { status } = application;
  const submittedDate = new Date(application.submitted_at).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const isPendingGuardian = status === "pending_guardian_confirmation";
  const isSubmitted = status === "submitted";
  const isAccepted = status === "accepted";
  const isRejected = status === "rejected";

  return (
    <div className="el-card flex flex-col gap-5" style={{ maxWidth: 480, margin: "2rem auto", padding: "1.75rem" }}>
      <div className="flex flex-col gap-2">
        <span className={`el-badge el-badge-dot ${STATUS_BADGE[status] ?? ""}`} style={{ alignSelf: "flex-start" }}>
          {STATUS_LABELS[status] ?? status}
        </span>
        <h1 style={{ margin: 0, fontFamily: "var(--font-display)", fontWeight: 800, fontStretch: "118%", fontSize: 28, lineHeight: "33px" }}>
          Hi {application.applicant_name}
        </h1>
      </div>

      {(isPendingGuardian || isSubmitted) && (
        <div className="el-status-notice">
          <SpinnerIcon />
          <span>
            Nothing to do right now.{" "}
            {isPendingGuardian
              ? "We're waiting for your parent/guardian to confirm consent by email."
              : "We'll email you as soon as there's a decision."}
          </span>
        </div>
      )}

      <ul className="el-status-timeline">
        <StatusStep title="Application submitted" meta={submittedDate} state="done" />
        {/* Only shown while it's actually pending — for an adult applicant
            (or once it's resolved) there's no way to tell from `status`
            alone whether a guardian confirmation step ever applied, so it's
            not asserted as "done" the rest of the time. */}
        {isPendingGuardian && <StatusStep title="Parent/guardian confirmation" state="current" />}
        {isAccepted && <StatusStep title="Accepted" state="done" />}
        {isRejected && <StatusStep title="Not accepted" meta={application.decision_notes ?? undefined} state="declined" />}
        {isSubmitted && <StatusStep title="Decision" meta="Usually takes a few days. We'll email you." state="current" />}
        {isPendingGuardian && <StatusStep title="Decision" state="upcoming" />}
      </ul>
    </div>
  );
}
