"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { setFormOpen, setFormClosesAt } from "@/lib/actions/application-forms";
import { saveFormAsTemplate } from "@/lib/actions/form-templates";

export function FormHeader({
  formId,
  exchangeId,
  title,
  kind,
  initialIsOpen,
  initialClosesAt,
  publicUrl,
  previewUrl,
  responseCount,
}: {
  formId: string;
  exchangeId: string;
  title: string;
  kind: "application" | "generic";
  initialIsOpen: boolean;
  initialClosesAt: string | null;
  publicUrl: string;
  previewUrl: string;
  responseCount: number;
}) {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(initialIsOpen);
  const [closesAt, setClosesAt] = useState(initialClosesAt ? initialClosesAt.slice(0, 16) : "");
  const [copied, setCopied] = useState(false);
  const [savingTemplate, setSavingTemplate] = useState(false);

  const isPastDeadline = !!closesAt && new Date(closesAt) <= new Date();
  const statusLabel = !isOpen ? "Closed" : isPastDeadline ? "Closed — past due date" : "Open";
  // Purely derived display text — closesAt itself stays the source of truth
  // edited via the datetime-local input below; this just formats it for the
  // "Open · closes 15 Mar" badge copy the mockup uses.
  const dueDateLabel =
    isOpen && closesAt && !isPastDeadline
      ? new Date(closesAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })
      : null;
  const statusBadgeClass = isOpen && !isPastDeadline ? "el-badge-success" : isPastDeadline ? "el-badge-warning" : "el-badge";

  async function handleToggleOpen() {
    const next = !isOpen;
    setIsOpen(next);
    await setFormOpen(formId, exchangeId, next);
  }

  async function handleSaveClosesAt(value: string) {
    setClosesAt(value);
    await setFormClosesAt(formId, exchangeId, value ? new Date(value).toISOString() : null);
  }

  async function handleCopyLink() {
    await navigator.clipboard.writeText(publicUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  async function handleSaveAsTemplate() {
    const name = window.prompt("Save as template — name it:", title);
    if (!name) return;
    setSavingTemplate(true);
    await saveFormAsTemplate(formId, name);
    setSavingTemplate(false);
  }

  const base = `/exchanges/${exchangeId}/forms/${formId}`;
  const questionsHref = base;
  const responsesHref = `${base}/responses`;
  const onQuestions = pathname === questionsHref;

  return (
    <div className="el-form-header">
      <div className="el-form-header-top">
        <div className="el-form-header-meta">
          <Link href={`/exchanges/${exchangeId}/forms`} className="el-muted flex items-center gap-1">
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M15 5l-7 7 7 7" />
            </svg>
            All forms
          </Link>
          <h2 style={{ fontSize: "1.2rem" }}>{title}</h2>
          <span className="tag" style={{ background: "var(--bg4)", color: "var(--text2)" }}>
            {kind === "application" ? "Application" : "Generic form"}
          </span>
          <span className={`el-badge ${statusBadgeClass}`}>
            {statusLabel}
            {dueDateLabel ? ` · closes ${dueDateLabel}` : ""}
          </span>
        </div>

        <div className="el-form-header-actions">
          <label className="toggle-switch" title={isOpen ? "Stop accepting responses" : "Start accepting responses"}>
            <input type="checkbox" checked={isOpen} onChange={handleToggleOpen} />
            <span className="track" />
          </label>
          <span className="el-muted">Accepting responses</span>

          <input
            className="el-input"
            type="datetime-local"
            value={closesAt}
            onChange={(e) => handleSaveClosesAt(e.target.value)}
            title="Due date (optional)"
            style={{ width: 190, height: 32, fontSize: ".78rem" }}
          />

          <a href={previewUrl} target="_blank" rel="noreferrer" className="el-btn-outline" style={{ height: 32, fontSize: 13 }}>
            Preview
          </a>

          <button
            type="button"
            className="el-btn-outline"
            style={{ height: 32, fontSize: 13 }}
            onClick={handleCopyLink}
            disabled={!isOpen}
          >
            {copied ? "Copied!" : "Copy link"}
          </button>

          <button
            type="button"
            className="el-btn-outline"
            style={{ height: 32, fontSize: 13 }}
            onClick={handleSaveAsTemplate}
            disabled={savingTemplate}
          >
            {savingTemplate ? "Saving..." : "Save as template"}
          </button>
        </div>
      </div>

      <div className="el-muted" style={{ display: "flex", alignItems: "center", gap: 6 }}>
        Public link
        <span style={{ fontFamily: "var(--font-mono)", color: "var(--text)", fontSize: 13 }}>{publicUrl}</span>
      </div>

      <div className="el-form-tabs">
        <Link href={questionsHref} className={`el-form-tab ${onQuestions ? "active" : ""}`}>
          Questions
        </Link>
        <Link href={responsesHref} className={`el-form-tab ${!onQuestions ? "active" : ""}`}>
          Responses <span className="count">{responseCount}</span>
        </Link>
      </div>
    </div>
  );
}
