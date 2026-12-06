"use client";

import { useState } from "react";
import Link from "next/link";
import { decideApplication, setApplicationFlag, saveApplicationNotes } from "@/lib/actions/applications";
import { buildQuestionColumns, formatAnswerForDisplay } from "@/lib/applications/format-answer";
import { SENSITIVE_TYPES, type Question } from "@/lib/applications/types";
import type { Json } from "@/types/database.types";

const STATUS_LABELS: Record<string, string> = {
  pending_guardian_confirmation: "Awaiting guardian",
  submitted: "Submitted",
  accepted: "Accepted",
  rejected: "Rejected",
};

const STATUS_BADGE_CLASS: Record<string, string> = {
  pending_guardian_confirmation: "el-badge-warning",
  submitted: "el-badge",
  accepted: "el-badge-success",
  rejected: "el-badge-error",
};

export type SpreadsheetRow = {
  id: string;
  applicant_name: string | null;
  applicant_email: string | null;
  status: string;
  is_minor: boolean;
  flagged: boolean;
  submitted_at: string;
  decision_notes: string | null;
  answers: Record<string, Json>;
};

function LockIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="5" y="11" width="14" height="9" rx="1.5" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}

function FlagIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 21V4h11l-2 4 2 4H5" />
    </svg>
  );
}

export function ResponsesSpreadsheet({
  exchangeId,
  formId,
  formKind,
  questions,
  rows: initialRows,
  filesByApplicationAndQuestion,
}: {
  exchangeId: string;
  formId: string;
  formKind: "application" | "generic";
  questions: Question[];
  rows: SpreadsheetRow[];
  filesByApplicationAndQuestion: Record<string, { id: string; file_name: string }[]>;
}) {
  const [rows, setRows] = useState(initialRows);
  const [search, setSearch] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const columns = buildQuestionColumns(questions);
  const questionById = new Map(questions.map((q) => [q.id, q]));
  const responsesBase = `/exchanges/${exchangeId}/forms/${formId}/responses`;

  function cellValue(row: SpreadsheetRow, col: { id: string; header: string }): string {
    const q = questionById.get(col.id);
    if (!q) return "";
    if (q.type === "file_upload") {
      return (filesByApplicationAndQuestion[`${row.id}:${col.id}`] ?? []).map((d) => d.file_name).join("; ");
    }
    return formatAnswerForDisplay(q, row.answers[col.id]);
  }

  const term = search.trim().toLowerCase();
  const filtered = !term
    ? rows
    : rows.filter(
        (r) =>
          (r.applicant_name ?? "").toLowerCase().includes(term) ||
          (r.applicant_email ?? "").toLowerCase().includes(term) ||
          columns.some((c) => cellValue(r, c).toLowerCase().includes(term)),
      );

  function updateRow(id: string, patch: Partial<SpreadsheetRow>) {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }

  async function handleFlagToggle(row: SpreadsheetRow) {
    const next = !row.flagged;
    updateRow(row.id, { flagged: next });
    await setApplicationFlag(row.id, next);
  }

  async function handleNotesBlur(row: SpreadsheetRow) {
    await saveApplicationNotes(row.id, row.decision_notes ?? "");
  }

  async function handleDecision(row: SpreadsheetRow, decision: "accepted" | "rejected") {
    if (!confirm(`Mark ${row.applicant_name ?? "this respondent"} as ${decision}? This emails the applicant.`)) return;
    setPending(row.id);
    await decideApplication(row.id, decision, row.decision_notes ?? "");
    updateRow(row.id, { status: decision });
    setPending(null);
  }

  function handleCopyTable() {
    const header = [
      "Name",
      "Email",
      "Status",
      "Flagged",
      "Submitted",
      ...columns.map((c) => c.header),
      "Notes",
    ];
    const lines = filtered.map((r) =>
      [
        r.applicant_name ?? "",
        r.applicant_email ?? "",
        STATUS_LABELS[r.status] ?? r.status,
        r.flagged ? "yes" : "no",
        new Date(r.submitted_at).toLocaleDateString(),
        ...columns.map((c) => cellValue(r, c)),
        r.decision_notes ?? "",
      ].join("\t"),
    );
    navigator.clipboard.writeText([header.join("\t"), ...lines].join("\n"));
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2" style={{ flexWrap: "wrap" }}>
        <input
          className="el-input"
          placeholder="Search name, email, or any answer..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ maxWidth: 320 }}
        />
        <span className="el-muted" style={{ fontSize: ".82rem" }}>
          {filtered.length} of {rows.length}
        </span>
        <div style={{ marginLeft: "auto" }} className="flex gap-2">
          <button type="button" className="el-btn-outline" onClick={handleCopyTable}>
            {copied ? "Copied!" : "Copy table"}
          </button>
          <button type="button" className="el-btn-outline" onClick={() => window.print()}>
            Print
          </button>
          {formKind === "application" && (
            <Link className="el-btn-outline" href={`${responsesBase}/import`}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 20V9M7 14l5-5 5 5M5 4h14" />
              </svg>
              Import CSV
            </Link>
          )}
          <a className="el-btn" href={`${responsesBase}/export?format=csv`}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
            </svg>
            Export CSV
          </a>
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="el-muted">No matching responses.</p>
      ) : (
        <div className="el-table-wrap el-table-sticky-first el-responses-print">
          <table className="el-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Status</th>
                <th>Submitted</th>
                {columns.map((c) => (
                  <th key={c.id}>{c.header}</th>
                ))}
                <th>Notes</th>
                {formKind === "application" && <th className="no-print">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id} className={r.flagged ? "is-flagged" : r.status === "rejected" ? "is-declined" : ""}>
                  <td style={{ minWidth: 200 }}>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        className={`el-icon-btn no-print ${r.flagged ? "is-on" : ""}`}
                        aria-label={r.flagged ? `Unflag ${r.applicant_name ?? "respondent"}` : `Flag ${r.applicant_name ?? "respondent"}`}
                        aria-pressed={r.flagged}
                        onClick={() => handleFlagToggle(r)}
                      >
                        <FlagIcon />
                      </button>
                      <Link href={`${responsesBase}/individual?id=${r.id}`} style={{ fontWeight: 600 }}>
                        {r.applicant_name ?? "(no name)"}
                      </Link>
                      {r.is_minor && <span className="el-badge">Minor</span>}
                      {/* The flag toggle button above is .no-print (icon buttons print
                          poorly); mirror its state as plain text for the printed table. */}
                      {r.flagged && <span className="el-responses-print-only">Flagged</span>}
                    </div>
                  </td>
                  <td>{r.applicant_email ?? ""}</td>
                  <td>
                    <span className={`el-badge ${STATUS_BADGE_CLASS[r.status] ?? "el-badge"}`}>
                      {STATUS_LABELS[r.status] ?? r.status}
                    </span>
                  </td>
                  <td className="num">{new Date(r.submitted_at).toLocaleDateString()}</td>
                  {columns.map((c) => {
                    const q = questionById.get(c.id);
                    const value = cellValue(r, c);
                    const isSensitive = !!q && SENSITIVE_TYPES.has(q.type) && value !== "";
                    return (
                      <td key={c.id} style={{ maxWidth: 280 }}>
                        {isSensitive ? (
                          <span className="el-table-cell-locked">
                            <LockIcon />
                            {value}
                          </span>
                        ) : (
                          value
                        )}
                      </td>
                    );
                  })}
                  <td style={{ maxWidth: 220 }}>
                    <textarea
                      className="el-table-notes no-print"
                      rows={1}
                      value={r.decision_notes ?? ""}
                      onChange={(e) => updateRow(r.id, { decision_notes: e.target.value })}
                      onBlur={() => handleNotesBlur(r)}
                    />
                    <span className="el-responses-print-only">{r.decision_notes ?? ""}</span>
                  </td>
                  {formKind === "application" && (
                    <td className="no-print">
                      <div className="flex gap-1" style={{ flexWrap: "nowrap" }}>
                        <button
                          type="button"
                          className="el-dec-btn el-dec-btn-accept"
                          disabled={pending !== null}
                          onClick={() => handleDecision(r, "accepted")}
                        >
                          Accept
                        </button>
                        <button
                          type="button"
                          className="el-dec-btn el-dec-btn-decline"
                          disabled={pending !== null}
                          onClick={() => handleDecision(r, "rejected")}
                        >
                          Decline
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
