"use client";

import { useMemo, useRef, useState } from "react";
import { submitApplication } from "@/lib/actions/applications";
import { SENSITIVE_TYPES, type Question } from "@/lib/applications/types";

function computeIsMinor(dob: string, exchangeStartDate: string | null, ageThreshold: number): boolean {
  if (!dob || !exchangeStartDate) return false;
  const d = new Date(dob);
  const ref = new Date(exchangeStartDate);
  if (Number.isNaN(d.getTime()) || Number.isNaN(ref.getTime())) return false;
  let age = ref.getFullYear() - d.getFullYear();
  const hadBirthday =
    ref.getMonth() > d.getMonth() || (ref.getMonth() === d.getMonth() && ref.getDate() >= d.getDate());
  if (!hadBirthday) age -= 1;
  return age < ageThreshold;
}

// A question is visible unless it has a `visibleIf` condition that isn't
// (yet) satisfied by the applicant's answer to an earlier trigger question.
function isQuestionVisible(question: Question, triggerValues: Record<string, string>): boolean {
  if (!("visibleIf" in question) || !question.visibleIf) return true;
  return triggerValues[question.visibleIf.questionId] === question.visibleIf.equals;
}

function AlertIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true" style={{ flex: "none", marginTop: 2 }}>
      <circle cx="12" cy="12" r="9.5" />
      <path d="M12 7v6M12 16.5v.5" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <div role="alert" className="el-error el-error-phone">
      <AlertIcon />
      <span>{message}</span>
    </div>
  );
}

function QuestionDescription({ description }: { description?: string }) {
  if (!description) return null;
  return (
    <p className="el-muted" style={{ fontSize: ".82rem", marginTop: "-.2rem", marginBottom: ".4rem", whiteSpace: "pre-wrap" }}>
      {description}
    </p>
  );
}

function RankingField({
  question,
  error,
}: {
  question: Extract<Question, { type: "ranking" }>;
  error?: string;
}) {
  const name = `q_${question.id}`;
  const [order, setOrder] = useState(() => question.options.filter(Boolean));
  const dragIndex = useRef<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  function handleDrop(index: number) {
    if (dragIndex.current === null || dragIndex.current === index) {
      setDragOverIndex(null);
      return;
    }
    setOrder((prev) => {
      const next = [...prev];
      const [moved] = next.splice(dragIndex.current!, 1);
      next.splice(index, 0, moved);
      return next;
    });
    dragIndex.current = null;
    setDragOverIndex(null);
  }

  return (
    <div className="form-group">
      <label>
        {question.label || "Untitled question"}
        {question.required && <span style={{ color: "var(--accent5)" }}> *</span>}
      </label>
      <QuestionDescription description={question.description} />
      <input type="hidden" name={name} value={JSON.stringify(order)} readOnly />
      <div className="rank-list">
        {order.map((item, i) => (
          <div
            key={item}
            className={`rank-item ${dragOverIndex === i ? "drag-over" : ""}`}
            draggable
            onDragStart={() => (dragIndex.current = i)}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOverIndex(i);
            }}
            onDragLeave={() => setDragOverIndex(null)}
            onDrop={() => handleDrop(i)}
          >
            <span className="rank-handle">☰</span>
            <span className="rank-num">{i + 1}</span>
            <span>{item}</span>
          </div>
        ))}
      </div>
      <FieldError message={error} />
    </div>
  );
}

function QuestionField({
  question,
  error,
  isPaged,
  onTriggerChange,
}: {
  question: Question;
  error?: string;
  isPaged: boolean;
  onTriggerChange: (questionId: string, value: string) => void;
}) {
  const name = `q_${question.id}`;
  const required = !isPaged && question.required;

  if (question.type === "ranking") {
    return <RankingField question={question} error={error} />;
  }

  return (
    <div className="form-group">
      <label>
        {question.label || "Untitled question"}
        {question.required && <span style={{ color: "var(--accent5)" }}> *</span>}
      </label>
      <QuestionDescription description={question.description} />

      {question.type === "short_text" && (
        <input className={`input-field${error ? " input-field-error" : ""}`} name={name} required={required} placeholder={question.placeholder} />
      )}
      {question.type === "long_text" && (
        <textarea
          className={`input-field${error ? " input-field-error" : ""}`}
          name={name}
          rows={4}
          required={required}
          placeholder={question.placeholder}
        />
      )}
      {question.type === "number" && (
        <input
          className={`input-field${error ? " input-field-error" : ""}`}
          type="number"
          name={name}
          required={required}
          min={question.min}
          max={question.max}
        />
      )}
      {question.type === "phone" && (
        <input className={`input-field${error ? " input-field-error" : ""}`} type="tel" name={name} required={required} />
      )}
      {question.type === "single_choice" && (
        <div className="flex flex-col gap-2">
          {question.options.map((opt, i) => (
            <label key={i} className="el-phone-radio-card">
              <input
                type="radio"
                name={name}
                value={opt}
                required={required}
                onChange={(e) => onTriggerChange(question.id, e.target.value)}
              />
              {opt}
            </label>
          ))}
        </div>
      )}
      {question.type === "multi_choice" && (
        <div className="flex flex-col gap-2">
          {question.options.map((opt, i) => (
            <label key={i} className="el-phone-radio-card">
              <input type="checkbox" name={name} value={opt} />
              {opt}
            </label>
          ))}
        </div>
      )}
      {question.type === "yes_no" && (
        <div className="flex gap-2">
          <label className="el-phone-radio-card" style={{ flex: 1, justifyContent: "center" }}>
            <input
              type="radio"
              name={name}
              value="yes"
              required={required}
              onChange={(e) => onTriggerChange(question.id, e.target.value)}
            />
            Yes
          </label>
          <label className="el-phone-radio-card" style={{ flex: 1, justifyContent: "center" }}>
            <input type="radio" name={name} value="no" onChange={(e) => onTriggerChange(question.id, e.target.value)} />
            No
          </label>
        </div>
      )}
      {question.type === "rating" && (
        <div className="flex gap-2">
          {Array.from({ length: question.scale }, (_, i) => i + 1).map((n) => (
            <label key={n} style={{ display: "flex", alignItems: "center", gap: ".25rem" }}>
              <input
                type="radio"
                name={name}
                value={String(n)}
                required={required}
                onChange={(e) => onTriggerChange(question.id, e.target.value)}
              />
              {n}
            </label>
          ))}
        </div>
      )}
      {question.type === "date" && (
        <input className={`input-field${error ? " input-field-error" : ""}`} type="date" name={name} required={required} />
      )}
      {question.type === "file_upload" && (
        <input className={`input-field${error ? " input-field-error" : ""}`} type="file" name={name} required={required} accept="image/*,.pdf" />
      )}
      {(question.type === "dietary" || question.type === "health_accessibility") && (
        <textarea className={`input-field${error ? " input-field-error" : ""}`} name={name} rows={3} required={required} />
      )}

      <FieldError message={error} />
    </div>
  );
}

export function ApplicationFormView({
  formId,
  kind,
  title,
  introText,
  questions,
  exchangeStartDate,
  ageThreshold,
  previewMode,
}: {
  formId: string;
  kind: "application" | "generic";
  title: string;
  introText: string | null;
  questions: Question[];
  exchangeStartDate: string | null;
  ageThreshold: number;
  previewMode?: boolean;
}) {
  const isApplication = kind === "application";
  const [dob, setDob] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<{ isMinor: boolean } | null>(null);
  const [triggerValues, setTriggerValues] = useState<Record<string, string>>({});
  const [currentPage, setCurrentPage] = useState(0);

  const isMinor = useMemo(
    () => computeIsMinor(dob, exchangeStartDate, ageThreshold),
    [dob, exchangeStartDate, ageThreshold],
  );

  // Split the configured questions into pages on `page_break` markers, and
  // remember which page each remaining question (and the fixed/consent
  // fields) lives on, so a post-submit field error can jump back to it.
  const { pages, fieldKeyToPage } = useMemo(() => {
    const result: { heading?: string; questions: Question[] }[] = [];
    const keyToPage: Record<string, number> = {
      applicant_first_name: 0,
      applicant_surname: 0,
      applicant_email: 0,
      applicant_dob: 0,
      guardian_name: 0,
      guardian_email: 0,
      guardian_relationship: 0,
    };
    let current: Question[] = [];
    let heading: string | undefined;
    for (const q of questions) {
      if (q.type === "page_break") {
        result.push({ heading, questions: current });
        current = [];
        heading = q.label || undefined;
        continue;
      }
      keyToPage[`q_${q.id}`] = result.length;
      current.push(q);
    }
    result.push({ heading, questions: current });
    keyToPage.consent_general = result.length - 1;
    keyToPage.consent_sensitive = result.length - 1;
    return { pages: result, fieldKeyToPage: keyToPage };
  }, [questions]);

  const isPaged = pages.length > 1;
  const isLastPage = currentPage === pages.length - 1;

  const hasSensitiveQuestion = questions
    .filter((q) => isQuestionVisible(q, triggerValues))
    .some((q) => SENSITIVE_TYPES.has(q.type));

  function handleTriggerChange(questionId: string, value: string) {
    setTriggerValues((prev) => ({ ...prev, [questionId]: value }));
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (previewMode) {
      setSubmitted({ isMinor });
      return;
    }

    setSubmitting(true);
    setFormError(null);
    setFieldErrors({});
    const formData = new FormData(e.currentTarget);
    const res = await submitApplication(formId, formData);
    setSubmitting(false);

    if (res.error) {
      setFormError(res.error);
      return;
    }
    if (res.fieldErrors) {
      setFieldErrors(res.fieldErrors);
      const pageIndexes = Object.keys(res.fieldErrors).map((k) => fieldKeyToPage[k] ?? 0);
      if (pageIndexes.length) setCurrentPage(Math.min(...pageIndexes));
      return;
    }
    if (res.statusToken) {
      setSubmitted({ isMinor: !!res.isMinor });
    }
  }

  if (submitted) {
    const label = isApplication ? "application" : "response";
    return (
      <div className="el-card" style={{ maxWidth: 520, margin: "3rem auto", textAlign: "center", padding: "2rem" }}>
        <div className="el-toast" role="status" style={{ display: "inline-flex", margin: "0 auto 1rem" }}>
          <span className="el-toast-icon">
            <CheckIcon />
          </span>
          <div className="el-toast-content">
            <div className="el-toast-title">{previewMode ? `Preview: ${label} submitted` : `Your ${label} was submitted`}</div>
          </div>
        </div>
        <p className="el-muted">
          {!isApplication
            ? "Thanks — your response was recorded."
            : submitted.isMinor
              ? "We've emailed your parent/guardian a confirmation link. Once they confirm, we'll email you a link to check your application status."
              : "We've emailed you a link to check your application status."}
        </p>
      </div>
    );
  }

  const currentPageErrorCount = Object.keys(fieldErrors).filter((k) => (fieldKeyToPage[k] ?? 0) === currentPage).length;

  return (
    <form
      onSubmit={handleSubmit}
      className="el-card"
      style={{ maxWidth: 640, margin: "2rem auto", display: "flex", flexDirection: "column", gap: "1rem", padding: "1.5rem" }}
    >
      {previewMode && (
        <div
          style={{
            background: "var(--accent2)",
            color: "#fff",
            borderRadius: 6,
            padding: ".5rem .75rem",
            fontSize: ".82rem",
          }}
        >
          Preview mode — nothing submitted here is saved.
        </div>
      )}

      <h1 style={{ fontSize: "1.3rem", fontWeight: 700 }}>{title}</h1>
      {introText && <p className="el-muted">{introText}</p>}

      {isPaged && (
        <div className="flex flex-col gap-2">
          <span className="el-eyebrow">
            Step {currentPage + 1} of {pages.length}
            {pages[currentPage]?.heading ? ` · ${pages[currentPage].heading}` : ""}
          </span>
          <div className="el-phone-progress-segs">
            {pages.map((_, i) => (
              <div key={i} className="el-phone-progress-seg" style={{ background: i <= currentPage ? "var(--text)" : "var(--border)" }} />
            ))}
          </div>
        </div>
      )}

      {currentPageErrorCount > 0 && (
        <div role="alert" className="el-banner">
          <span style={{ color: "var(--error)", display: "flex", paddingTop: 1 }}>
            <AlertIcon />
          </span>
          <div className="el-banner-content">
            <strong style={{ color: "var(--error)" }}>
              {currentPageErrorCount} answer{currentPageErrorCount === 1 ? "" : "s"} need{currentPageErrorCount === 1 ? "s" : ""} fixing
            </strong>{" "}
            before you can continue.
          </div>
        </div>
      )}

      {/* Honeypot: hidden from real visitors, bots that fill every field trip it. */}
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        style={{ position: "absolute", left: "-9999px", width: 1, height: 1 }}
      />

      <div style={{ display: currentPage === 0 ? "flex" : "none", flexDirection: "column", gap: "1rem" }}>
        {isApplication && (
          <>
            <div className="flex gap-2">
              <div className="form-group" style={{ flex: 1 }}>
                <label>First name *</label>
                <input className={`input-field${fieldErrors.applicant_first_name ? " input-field-error" : ""}`} name="applicant_first_name" required={!isPaged} />
                <FieldError message={fieldErrors.applicant_first_name} />
              </div>
              <div className="form-group" style={{ flex: 1 }}>
                <label>Surname *</label>
                <input className={`input-field${fieldErrors.applicant_surname ? " input-field-error" : ""}`} name="applicant_surname" required={!isPaged} />
                <FieldError message={fieldErrors.applicant_surname} />
              </div>
            </div>
            <div className="form-group">
              <label>Email *</label>
              <input className={`input-field${fieldErrors.applicant_email ? " input-field-error" : ""}`} type="email" name="applicant_email" required={!isPaged} />
              <FieldError message={fieldErrors.applicant_email} />
            </div>
            <div className="form-group">
              <label>Date of birth *</label>
              <input
                className={`input-field${fieldErrors.applicant_dob ? " input-field-error" : ""}`}
                type="date"
                name="applicant_dob"
                required={!isPaged}
                value={dob}
                onChange={(e) => setDob(e.target.value)}
              />
              <FieldError message={fieldErrors.applicant_dob} />
            </div>

            {isMinor && (
              <div style={{ border: "1px solid var(--border)", borderRadius: 8, padding: "1rem" }}>
                <p style={{ fontWeight: 600, marginBottom: ".5rem" }}>Parent / guardian consent</p>
                <p className="el-muted" style={{ fontSize: ".85rem", marginBottom: ".75rem" }}>
                  Based on the date of birth above, this applicant will be under {ageThreshold} during the exchange.
                  A parent or guardian must confirm consent by email before this application can be reviewed.
                </p>
                <div className="form-group">
                  <label>Parent/guardian name *</label>
                  <input className={`input-field${fieldErrors.guardian_name ? " input-field-error" : ""}`} name="guardian_name" required={isMinor && !isPaged} />
                  <FieldError message={fieldErrors.guardian_name} />
                </div>
                <div className="form-group">
                  <label>Parent/guardian email *</label>
                  <input className={`input-field${fieldErrors.guardian_email ? " input-field-error" : ""}`} type="email" name="guardian_email" required={isMinor && !isPaged} />
                  <FieldError message={fieldErrors.guardian_email} />
                </div>
                <div className="form-group">
                  <label>Relationship to applicant *</label>
                  <input className={`input-field${fieldErrors.guardian_relationship ? " input-field-error" : ""}`} name="guardian_relationship" required={isMinor && !isPaged} />
                  <FieldError message={fieldErrors.guardian_relationship} />
                </div>
              </div>
            )}
          </>
        )}

        {pages[0].questions
          .filter((q) => isQuestionVisible(q, triggerValues))
          .map((q) => (
            <QuestionField
              key={q.id}
              question={q}
              error={fieldErrors[`q_${q.id}`]}
              isPaged={isPaged}
              onTriggerChange={handleTriggerChange}
            />
          ))}
      </div>

      {pages.slice(1).map((page, i) => {
        const pageIndex = i + 1;
        return (
          <div
            key={pageIndex}
            style={{ display: currentPage === pageIndex ? "flex" : "none", flexDirection: "column", gap: "1rem" }}
          >
            {page.heading && <h2 style={{ fontSize: "1.05rem", fontWeight: 600 }}>{page.heading}</h2>}
            {page.questions
              .filter((q) => isQuestionVisible(q, triggerValues))
              .map((q) => (
                <QuestionField
                  key={q.id}
                  question={q}
                  error={fieldErrors[`q_${q.id}`]}
                  isPaged={isPaged}
                  onTriggerChange={handleTriggerChange}
                />
              ))}
          </div>
        );
      })}

      {isLastPage && (
        <>
          <div className="form-group">
            <label style={{ display: "flex", alignItems: "flex-start", gap: ".5rem" }}>
              <input type="checkbox" name="consent_general" style={{ marginTop: ".2rem" }} />
              <span>
                I consent to my personal data being processed to handle this {isApplication ? "application" : "submission"},
                as described in the organization&apos;s privacy notice. *
              </span>
            </label>
            <FieldError message={fieldErrors.consent_general} />
          </div>

          {hasSensitiveQuestion && (
            <div className="form-group">
              <label style={{ display: "flex", alignItems: "flex-start", gap: ".5rem" }}>
                <input type="checkbox" name="consent_sensitive" style={{ marginTop: ".2rem" }} />
                <span>
                  I explicitly consent to sharing the health, dietary, or accessibility information I&apos;ve
                  provided above, for the purpose of planning accommodations during the exchange. *
                </span>
              </label>
              <FieldError message={fieldErrors.consent_sensitive} />
            </div>
          )}
        </>
      )}

      {formError && (
        <div role="alert" className="el-error el-error-phone">
          <AlertIcon />
          <span>{formError}</span>
        </div>
      )}

      <div className="el-phone-footer-nav">
        {isPaged && currentPage > 0 && (
          <button type="button" className="btn btn-outline el-btn-phone" onClick={() => setCurrentPage((p) => p - 1)}>
            Back
          </button>
        )}
        {isPaged && !isLastPage ? (
          <button type="button" className="btn el-btn-phone" onClick={() => setCurrentPage((p) => p + 1)}>
            Next
          </button>
        ) : (
          <button type="submit" className="btn el-btn-phone" disabled={submitting}>
            {submitting ? "Submitting..." : isApplication ? "Submit application" : "Submit"}
          </button>
        )}
      </div>
    </form>
  );
}
