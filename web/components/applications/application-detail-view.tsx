"use client";

import { useState } from "react";
import { revealSensitiveData, decideApplication, setApplicationFlag, saveApplicationNotes } from "@/lib/actions/applications";
import { eraseApplication, exportApplicantData } from "@/lib/actions/gdpr";
import type { Question } from "@/lib/applications/types";
import type { Json } from "@/types/database.types";

type Application = {
  id: string;
  applicant_name: string | null;
  applicant_email: string | null;
  applicant_dob: string | null;
  is_minor: boolean;
  status: string;
  flagged: boolean;
  answers: Json;
  guardian_name: string | null;
  guardian_email: string | null;
  guardian_relationship: string | null;
  guardian_consent_confirmed_at: string | null;
  decision_notes: string | null;
  submitted_at: string;
};

type AppDocument = {
  id: string;
  question_id: string | null;
  document_type: string;
  file_name: string;
  created_at: string;
};

export function ApplicationDetailView({
  exchangeId,
  formId,
  formKind,
  application,
  questions,
  documents,
  canSeeSensitive,
}: {
  exchangeId: string;
  formId: string;
  formKind: "application" | "generic";
  application: Application;
  questions: Question[];
  documents: AppDocument[];
  canSeeSensitive: boolean;
}) {
  const [sensitive, setSensitive] = useState<{
    dietary_info: string | null;
    health_accessibility: string | null;
  } | null>(null);
  const [notes, setNotes] = useState(application.decision_notes ?? "");
  const [flagged, setFlagged] = useState(application.flagged);
  const [pending, setPending] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const answers = (application.answers ?? {}) as Record<string, Json>;
  const hasSensitiveQuestion = questions.some((q) => q.type === "dietary" || q.type === "health_accessibility");
  const answerQuestions = questions.filter(
    (q) => q.type !== "dietary" && q.type !== "health_accessibility" && q.type !== "file_upload",
  );

  async function handleReveal() {
    setPending("reveal");
    const res = await revealSensitiveData(application.id);
    setPending(null);
    if (res.error) {
      setMessage(res.error);
      return;
    }
    setSensitive(res.data ?? null);
  }

  async function handleFlagToggle() {
    const next = !flagged;
    setFlagged(next);
    await setApplicationFlag(application.id, next);
  }

  async function handleNotesBlur() {
    await saveApplicationNotes(application.id, notes);
  }

  async function handleDecision(decision: "accepted" | "rejected") {
    if (!confirm(`Mark this application as ${decision}? This emails the applicant.`)) return;
    setPending(decision);
    const res = await decideApplication(application.id, decision, notes);
    setPending(null);
    setMessage(res.error ?? "Decision saved.");
  }

  async function handleExport() {
    setPending("export");
    const res = await exportApplicantData(application.id);
    setPending(null);
    if (res.error) {
      setMessage(res.error);
      return;
    }
    const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `application-${application.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleErase() {
    if (!confirm("Erase this applicant's personal data? This permanently deletes documents and cannot be undone.")) {
      return;
    }
    setPending("erase");
    const res = await eraseApplication(application.id);
    setPending(null);
    setMessage(res.error ?? "Applicant data erased.");
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="el-card flex flex-col gap-2">
        <h2 className="text-base font-semibold">{application.applicant_name ?? "(no name collected)"}</h2>
        {application.applicant_email && <p className="el-muted">{application.applicant_email}</p>}
        {formKind === "application" && (
          <p className="el-muted">
            Date of birth: {application.applicant_dob ?? "—"}
            {application.is_minor && " (minor)"}
          </p>
        )}
        <p className="el-muted">Status: {application.status}</p>
        <label className="required-toggle-label" style={{ cursor: "pointer" }}>
          <span className="toggle-switch">
            <input type="checkbox" checked={flagged} onChange={handleFlagToggle} />
            <span className="track" />
          </span>
          Flagged for follow-up
        </label>
        {application.is_minor && (
          <div style={{ fontSize: ".85rem" }}>
            <p>
              Guardian: {application.guardian_name} ({application.guardian_relationship}) — {application.guardian_email}
            </p>
            <p>
              Guardian consent:{" "}
              {application.guardian_consent_confirmed_at
                ? `confirmed ${new Date(application.guardian_consent_confirmed_at).toLocaleString()}`
                : "not yet confirmed"}
            </p>
          </div>
        )}
      </div>

      <div className="el-card flex flex-col gap-3">
        <h3 className="text-sm font-semibold">Answers</h3>
        {answerQuestions.length === 0 && documents.length === 0 && <p className="el-muted">No additional answers.</p>}
        {answerQuestions.map((q) => (
          <div key={q.id} className="form-group">
            <label>{q.label}</label>
            <p>{Array.isArray(answers[q.id]) ? (answers[q.id] as string[]).join(", ") : String(answers[q.id] ?? "—")}</p>
          </div>
        ))}

        {documents.length > 0 && (
          <div className="form-group">
            <label>Documents</label>
            {documents.map((d) => (
              <div key={d.id}>
                <a href={`/exchanges/${exchangeId}/forms/${formId}/responses/${application.id}/documents/${d.id}/download`}>
                  {d.file_name}
                </a>{" "}
                <span className="el-muted" style={{ fontSize: ".8rem" }}>
                  ({d.document_type})
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {hasSensitiveQuestion && (
        <div className="el-card flex flex-col gap-2">
          <h3 className="text-sm font-semibold">Sensitive data (health / dietary / accessibility)</h3>
          {!canSeeSensitive ? (
            <p className="el-muted">Only owners/admins can view this.</p>
          ) : sensitive ? (
            <>
              {sensitive.dietary_info && <p>Dietary/allergies: {sensitive.dietary_info}</p>}
              {sensitive.health_accessibility && <p>Health/accessibility: {sensitive.health_accessibility}</p>}
              {!sensitive.dietary_info && !sensitive.health_accessibility && (
                <p className="el-muted">No sensitive data recorded.</p>
              )}
            </>
          ) : (
            <button type="button" className="btn btn-outline btn-sm" onClick={handleReveal} disabled={pending === "reveal"}>
              {pending === "reveal" ? "Loading..." : "Reveal (logged)"}
            </button>
          )}
        </div>
      )}

      <div className="el-card flex flex-col gap-2">
        <h3 className="text-sm font-semibold">{formKind === "application" ? "Decision" : "Notes"}</h3>
        <textarea
          className="input-field"
          rows={2}
          placeholder={formKind === "application" ? "Notes (shown to the applicant if rejected)" : "Notes"}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          onBlur={handleNotesBlur}
        />
        {formKind === "application" && (
          <div className="flex gap-2">
            <button type="button" className="btn btn-sm" onClick={() => handleDecision("accepted")} disabled={pending !== null}>
              Accept
            </button>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => handleDecision("rejected")}
              disabled={pending !== null}
            >
              Reject
            </button>
          </div>
        )}
      </div>

      {canSeeSensitive && (
        <div className="el-card flex flex-col gap-2">
          <h3 className="text-sm font-semibold">GDPR actions</h3>
          <div className="flex gap-2">
            <button type="button" className="btn btn-outline btn-sm" onClick={handleExport} disabled={pending !== null}>
              Export applicant data (Art. 15)
            </button>
            <button type="button" className="btn btn-danger btn-sm" onClick={handleErase} disabled={pending !== null}>
              Erase applicant data (Art. 17)
            </button>
          </div>
        </div>
      )}

      {message && <p className="el-muted">{message}</p>}
    </div>
  );
}
