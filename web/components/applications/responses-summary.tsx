import Link from "next/link";
import { QUESTION_TYPE_LABELS, SENSITIVE_TYPES, type Question } from "@/lib/applications/types";

type AppRow = { id: string; status: string; answers: Record<string, unknown> };

const STATUS_LABELS: Record<string, string> = {
  pending_guardian_confirmation: "Awaiting guardian",
  submitted: "Submitted",
  accepted: "Accepted",
  rejected: "Rejected",
};

function BarList({ rows, total }: { rows: { label: string; count: number }[]; total: number }) {
  return (
    <>
      {rows.map((r) => {
        const pct = total > 0 ? Math.round((r.count / total) * 100) : 0;
        return (
          <div key={r.label} className="el-summary-bar-row" title={`${r.label}: ${r.count} of ${total} (${pct}%)`}>
            <span className="el-summary-bar-label">{r.label}</span>
            <div className="el-summary-bar-track">
              <div className="el-summary-bar-fill" style={{ width: `${pct}%` }} />
            </div>
            <span className="el-summary-bar-count">
              {r.count} <span className="pct">{pct}%</span>
            </span>
          </div>
        );
      })}
    </>
  );
}

function QuestionSummaryCard({
  question,
  applications,
  exchangeId,
  formId,
  documentCountsByQuestion,
}: {
  question: Question;
  applications: AppRow[];
  exchangeId: string;
  formId: string;
  documentCountsByQuestion: Record<string, number>;
}) {
  const title = question.label || QUESTION_TYPE_LABELS[question.type];
  const questionHref = `/exchanges/${exchangeId}/forms/${formId}/responses/question?qid=${question.id}`;

  if (SENSITIVE_TYPES.has(question.type)) {
    const answeredCount = applications.filter((a) => a.answers[question.id] != null && a.answers[question.id] !== "").length;
    return (
      <div className="el-qsummary-card">
        <span className="el-qsummary-title">{title}</span>
        <div className="el-qsummary-sensitive">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="5" y="11" width="14" height="9" rx="1.5" />
            <path d="M8 11V7a4 4 0 0 1 8 0v4" />
          </svg>
          <span>
            {answeredCount} applicant{answeredCount === 1 ? "" : "s"} answered — this is special-category data, so
            it&apos;s only viewable per application (open an applicant&apos;s Individual view and use
            &ldquo;Reveal (logged)&rdquo;).
          </span>
        </div>
      </div>
    );
  }

  if (question.type === "single_choice" || question.type === "yes_no" || question.type === "rating") {
    const options =
      question.type === "single_choice"
        ? question.options.filter(Boolean)
        : question.type === "yes_no"
          ? ["yes", "no"]
          : Array.from({ length: question.scale }, (_, i) => String(i + 1));
    const counts = new Map(options.map((o) => [o, 0]));
    let answered = 0;
    for (const a of applications) {
      const v = a.answers[question.id];
      if (v == null || v === "") continue;
      const key = String(v);
      if (counts.has(key)) counts.set(key, (counts.get(key) ?? 0) + 1);
      answered++;
    }
    const rows = options.map((o) => ({
      label: question.type === "yes_no" ? (o === "yes" ? "Yes" : "No") : o,
      count: counts.get(o) ?? 0,
    }));
    return (
      <div className="el-qsummary-card">
        <div className="el-qsummary-head">
          <span className="el-qsummary-title">{title}</span>
          <span className="el-qsummary-n">n = {answered}</span>
        </div>
        <BarList rows={rows} total={answered} />
      </div>
    );
  }

  if (question.type === "multi_choice") {
    const options = question.options.filter(Boolean);
    const counts = new Map(options.map((o) => [o, 0]));
    let respondents = 0;
    for (const a of applications) {
      const v = a.answers[question.id];
      if (!Array.isArray(v) || v.length === 0) continue;
      respondents++;
      for (const o of v) {
        const key = String(o);
        if (counts.has(key)) counts.set(key, (counts.get(key) ?? 0) + 1);
      }
    }
    const rows = options.map((o) => ({ label: o, count: counts.get(o) ?? 0 }));
    return (
      <div className="el-qsummary-card">
        <div className="el-qsummary-head">
          <span className="el-qsummary-title">{title}</span>
          <span className="el-qsummary-n">n = {respondents}</span>
        </div>
        <p className="el-qsummary-sub">can select more than one</p>
        <BarList rows={rows} total={respondents} />
      </div>
    );
  }

  if (question.type === "ranking") {
    const options = question.options.filter(Boolean);
    const totals = new Map(options.map((o) => [o, { sum: 0, n: 0 }]));
    let respondents = 0;
    for (const a of applications) {
      const v = a.answers[question.id];
      if (!Array.isArray(v) || v.length === 0) continue;
      respondents++;
      v.forEach((o, i) => {
        const key = String(o);
        const t = totals.get(key);
        if (t) {
          t.sum += i + 1;
          t.n += 1;
        }
      });
    }
    const rows = options
      .map((o) => {
        const t = totals.get(o)!;
        return { option: o, avg: t.n > 0 ? t.sum / t.n : null };
      })
      .sort((a, b) => (a.avg ?? Infinity) - (b.avg ?? Infinity));
    return (
      <div className="el-qsummary-card">
        <div className="el-qsummary-head">
          <span className="el-qsummary-title">{title}</span>
          <span className="el-qsummary-n">n = {respondents}</span>
        </div>
        <p className="el-qsummary-sub">average rank (lower = ranked higher)</p>
        {rows.map((r) => (
          <div key={r.option} className="el-summary-rank-row">
            <span>{r.option}</span>
            <span className="el-muted">{r.avg !== null ? r.avg.toFixed(1) : "—"}</span>
          </div>
        ))}
      </div>
    );
  }

  if (question.type === "file_upload") {
    // File answers live in application_documents, never in `answers` —
    // the caller passes a pre-computed per-question count from that table.
    const count = documentCountsByQuestion[question.id] ?? 0;
    return (
      <div className="el-qsummary-card">
        <span className="el-qsummary-title">{title}</span>
        <p className="el-muted" style={{ fontSize: ".85rem" }}>
          {count} file{count === 1 ? "" : "s"} uploaded.{" "}
          <Link href={questionHref}>View in Question tab →</Link>
        </p>
      </div>
    );
  }

  // short_text, long_text, number, phone, date — Google Forms' Summary tab
  // lists every individual response under a free-text question (not just a
  // sample), in a scrollable panel so one popular question doesn't push the
  // rest of the page down.
  const answers = applications
    .map((a) => a.answers[question.id])
    .filter((v) => v != null && v !== "")
    .map((v) => String(v));
  return (
    <div className="el-qsummary-card">
      <div className="el-qsummary-head">
        <span className="el-qsummary-title">{title}</span>
        <span className="el-qsummary-n">
          {answers.length} response{answers.length === 1 ? "" : "s"}
        </span>
      </div>
      {answers.length === 0 ? (
        <p className="el-muted" style={{ fontSize: ".85rem" }}>
          No responses yet.
        </p>
      ) : (
        <div className="el-summary-answers">
          {answers.map((a, i) => (
            <p key={i} className="el-summary-answer-item">
              {a}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

export function ResponsesSummary({
  questions,
  applications,
  exchangeId,
  formId,
  documentCountsByQuestion,
}: {
  questions: Question[];
  applications: AppRow[];
  exchangeId: string;
  formId: string;
  documentCountsByQuestion: Record<string, number>;
}) {
  const statusCounts = applications.reduce<Record<string, number>>((acc, a) => {
    acc[a.status] = (acc[a.status] ?? 0) + 1;
    return acc;
  }, {});

  if (applications.length === 0) {
    return (
      <div className="el-empty">
        <svg
          width="28"
          height="28"
          viewBox="0 0 24 24"
          fill="none"
          stroke="var(--text3)"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          style={{ flex: "none" }}
        >
          <path d="M9 17V9M12 17V5M15 17v-4" />
          <rect x="3" y="3" width="18" height="18" rx="2" />
        </svg>
        <div>
          <p className="el-empty-title">No responses yet</p>
          <p className="el-empty-body">Once someone submits this form, a summary of every answer shows up here.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="el-summary-stats">
        <div className="el-summary-stat">
          <span className="value num">{applications.length}</span>
          <span className="label">Total responses</span>
        </div>
        {Object.entries(statusCounts).map(([status, count]) => (
          <div key={status} className="el-summary-stat">
            <span className="value num">{count}</span>
            <span className="label">{STATUS_LABELS[status] ?? status}</span>
          </div>
        ))}
      </div>

      <div className="el-summary-grid">
        {questions
          .filter((q) => q.type !== "page_break")
          .map((q) => (
            <QuestionSummaryCard
              key={q.id}
              question={q}
              applications={applications}
              exchangeId={exchangeId}
              formId={formId}
              documentCountsByQuestion={documentCountsByQuestion}
            />
          ))}
      </div>
    </div>
  );
}
