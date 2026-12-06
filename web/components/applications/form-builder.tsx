"use client";

import { useEffect, useRef, useState } from "react";
import {
  createDefaultQuestion,
  CONDITIONAL_TRIGGER_TYPES,
  QUESTION_TYPE_LABELS,
  SENSITIVE_TYPES,
  type Question,
  type QuestionType,
} from "@/lib/applications/types";
import { saveQuestions, saveFormDetails } from "@/lib/actions/application-forms";

type TriggerQuestion = Extract<Question, { type: "yes_no" } | { type: "single_choice" } | { type: "rating" }>;

const QUESTION_TYPES: QuestionType[] = [
  "short_text",
  "long_text",
  "single_choice",
  "multi_choice",
  "yes_no",
  "date",
  "number",
  "phone",
  "rating",
  "ranking",
  "file_upload",
  "dietary",
  "health_accessibility",
  "page_break",
];

// The per-card "change type" dropdown switches between real questions only —
// a page break is a structural marker with its own dedicated UI, not
// something you convert a question into or out of.
const SWITCHABLE_TYPES = QUESTION_TYPES.filter((t) => t !== "page_break");

// Short mono glyph + compact label for the palette row, and a `title`
// tooltip carrying the longer description — distinct from the canonical
// QUESTION_TYPE_LABELS (still used by the inline type <select> below),
// purely so the 240px-wide palette column doesn't wrap/truncate badly.
const QUESTION_GROUPS: { label: string; types: { type: QuestionType; icon: string; shortLabel: string; desc: string }[] }[] = [
  {
    label: "Basic",
    types: [
      { type: "short_text", icon: "Tx", shortLabel: "Short text", desc: "One-line answer" },
      { type: "long_text", icon: "¶", shortLabel: "Long text", desc: "Paragraph answer" },
      { type: "date", icon: "31", shortLabel: "Date", desc: "Date picker" },
      { type: "yes_no", icon: "Y/N", shortLabel: "Yes / No", desc: "Yes or no" },
    ],
  },
  {
    label: "Choices",
    types: [
      { type: "single_choice", icon: "◉", shortLabel: "Single choice", desc: "Pick one option" },
      { type: "multi_choice", icon: "☑", shortLabel: "Checkboxes", desc: "Pick multiple options" },
      { type: "ranking", icon: "⇅", shortLabel: "Ranking", desc: "Drag options into order" },
      { type: "rating", icon: "1–5", shortLabel: "Rating scale", desc: "1 to N scale" },
    ],
  },
  {
    label: "Specialized",
    types: [
      { type: "number", icon: "#", shortLabel: "Number", desc: "Numeric, with optional min/max" },
      { type: "phone", icon: "☏", shortLabel: "Phone number", desc: "Phone number" },
      { type: "file_upload", icon: "↑", shortLabel: "File upload", desc: "Document upload" },
      { type: "dietary", icon: "Di", shortLabel: "Dietary needs", desc: "Dietary restrictions (sensitive)" },
      { type: "health_accessibility", icon: "H/A", shortLabel: "Health / access.", desc: "Health / accessibility (sensitive)" },
    ],
  },
  {
    label: "Layout",
    types: [{ type: "page_break", icon: "§", shortLabel: "Page break", desc: "Start a new page" }],
  },
];

function GripIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <circle cx="9" cy="6" r="1.6" />
      <circle cx="15" cy="6" r="1.6" />
      <circle cx="9" cy="12" r="1.6" />
      <circle cx="15" cy="12" r="1.6" />
      <circle cx="9" cy="18" r="1.6" />
      <circle cx="15" cy="18" r="1.6" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 7h16M9 7V4h6v3M6 7l1 13a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-13" />
    </svg>
  );
}

function DuplicateIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="9" y="9" width="11" height="11" rx="1.5" />
      <path d="M5 15V6a2 2 0 0 1 2-2h9" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

// Changing a question's type away from a conditional-trigger-eligible type
// (or deleting it) can orphan another question's `visibleIf` pointing at it —
// without this, the dependent question would silently stay hidden forever.
function clearDanglingVisibleIf(questions: Question[], removedOrChangedId: string, newType?: QuestionType): Question[] {
  if (newType && CONDITIONAL_TRIGGER_TYPES.has(newType)) return questions;
  return questions.map((q) =>
    "visibleIf" in q && q.visibleIf?.questionId === removedOrChangedId ? ({ ...q, visibleIf: undefined } as Question) : q,
  );
}

function OptionRows({
  options,
  onChange,
  shape,
}: {
  options: string[];
  onChange: (options: string[]) => void;
  shape: "radio" | "checkbox" | "rank";
}) {
  return (
    <>
      {options.map((o, j) => (
        <div key={j} className="flex items-center gap-2">
          <span className={`el-qoption-shape el-qoption-shape-${shape}`} aria-hidden="true" />
          <input
            className="el-input"
            value={o}
            onChange={(e) => {
              const next = [...options];
              next[j] = e.target.value;
              onChange(next);
            }}
            style={{ flex: 1 }}
          />
          <button
            type="button"
            className="el-qcard-icon-btn danger"
            onClick={() => onChange(options.filter((_, k) => k !== j))}
            title="Remove option"
          >
            <TrashIcon />
          </button>
        </div>
      ))}
      <button
        type="button"
        className="el-btn-outline"
        onClick={() => onChange([...options, "New option"])}
        style={{ height: 32, fontSize: 13, alignSelf: "flex-start" }}
      >
        + Add option
      </button>
    </>
  );
}

function ConditionalVisibilitySection({
  question,
  allQuestions,
  index,
  onChange,
}: {
  question: Question;
  allQuestions: Question[];
  index: number;
  onChange: (next: Question) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const candidates = allQuestions
    .slice(0, index)
    .filter((q): q is TriggerQuestion => CONDITIONAL_TRIGGER_TYPES.has(q.type));
  const triggerQuestion = candidates.find((q) => q.id === question.visibleIf?.questionId);

  if (candidates.length === 0) return null;

  function setVisibleIf(next: { questionId: string; equals: string } | undefined) {
    onChange({ ...question, visibleIf: next } as Question);
  }

  if (!question.visibleIf || !triggerQuestion) {
    if (!expanded) {
      return (
        <button type="button" className="el-qlink" onClick={() => setExpanded(true)}>
          + Only show if...
        </button>
      );
    }
    return (
      <div className="flex flex-col gap-1" style={{ minWidth: 220 }}>
        <label className="el-label">Only show this question if...</label>
        <select
          className="el-input"
          value=""
          onChange={(e) => {
            const q = candidates.find((c) => c.id === e.target.value);
            if (!q) return;
            const defaultEquals = q.type === "yes_no" ? "yes" : q.type === "rating" ? "1" : (q.options?.[0] ?? "");
            setVisibleIf({ questionId: q.id, equals: defaultEquals });
            setExpanded(false);
          }}
        >
          <option value="">Choose a question...</option>
          {candidates.map((q) => (
            <option key={q.id} value={q.id}>
              {q.label || QUESTION_TYPE_LABELS[q.type]}
            </option>
          ))}
        </select>
      </div>
    );
  }

  const valueLabel =
    triggerQuestion.type === "single_choice"
      ? question.visibleIf.equals || "(option)"
      : triggerQuestion.type === "yes_no"
        ? question.visibleIf.equals === "yes"
          ? "Yes"
          : "No"
        : question.visibleIf.equals;

  return (
    <div className="el-qcondition-chip" onClick={() => setExpanded(true)}>
      <span>
        Shown if &ldquo;{triggerQuestion.label || QUESTION_TYPE_LABELS[triggerQuestion.type]}&rdquo; = {valueLabel}
      </span>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setVisibleIf(undefined);
        }}
      >
        ✕
      </button>
      {expanded && (
        <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()} style={{ marginLeft: ".5rem" }}>
          {triggerQuestion.type === "yes_no" && (
            <select
              className="el-input"
              value={question.visibleIf.equals}
              onChange={(e) => setVisibleIf({ questionId: triggerQuestion.id, equals: e.target.value })}
              style={{ width: 110 }}
            >
              <option value="yes">Yes</option>
              <option value="no">No</option>
            </select>
          )}
          {triggerQuestion.type === "single_choice" && (
            <select
              className="el-input"
              value={question.visibleIf.equals}
              onChange={(e) => setVisibleIf({ questionId: triggerQuestion.id, equals: e.target.value })}
              style={{ width: 160 }}
            >
              {triggerQuestion.options.map((o, i) => (
                <option key={i} value={o}>
                  {o || `Option ${i + 1}`}
                </option>
              ))}
            </select>
          )}
          {triggerQuestion.type === "rating" && (
            <select
              className="el-input"
              value={question.visibleIf.equals}
              onChange={(e) => setVisibleIf({ questionId: triggerQuestion.id, equals: e.target.value })}
              style={{ width: 90 }}
            >
              {Array.from({ length: triggerQuestion.scale }, (_, i) => i + 1).map((n) => (
                <option key={n} value={String(n)}>
                  {n}
                </option>
              ))}
            </select>
          )}
          <button type="button" className="el-qcard-icon-btn" onClick={() => setExpanded(false)} title="Done">
            <CheckIcon />
          </button>
        </div>
      )}
    </div>
  );
}

function DescriptionEditor({
  description,
  onChange,
}: {
  description?: string;
  onChange: (next: string | undefined) => void;
}) {
  const [expanded, setExpanded] = useState(!!description);

  if (!expanded) {
    return (
      <button type="button" className="el-qlink" onClick={() => setExpanded(true)}>
        + Add description
      </button>
    );
  }

  return (
    <textarea
      className="el-input"
      rows={2}
      placeholder="Description (optional help text shown under the question — instructions, a consent notice, etc.)"
      value={description ?? ""}
      onChange={(e) => onChange(e.target.value || undefined)}
      onBlur={() => {
        if (!description) setExpanded(false);
      }}
      style={{ fontSize: ".85rem", height: "auto", padding: "8px 10px" }}
    />
  );
}

function RequiredToggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="el-qtoggle-label">
      <span className="toggle-switch">
        <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="track" />
      </span>
      Required
    </label>
  );
}

function QuestionEditorCard({
  question,
  allQuestions,
  index,
  onChange,
  onRemove,
  onDuplicate,
  onChangeType,
  dragHandlers,
}: {
  question: Question;
  allQuestions: Question[];
  index: number;
  onChange: (next: Question) => void;
  onRemove: () => void;
  onDuplicate: () => void;
  onChangeType: (newType: QuestionType) => void;
  dragHandlers: {
    draggable: true;
    onDragStart: () => void;
    onDragOver: (e: React.DragEvent) => void;
    onDragLeave: () => void;
    onDrop: () => void;
    onDragEnd: () => void;
    dragClassName: string;
  };
}) {
  const isSensitive = SENSITIVE_TYPES.has(question.type);
  const { dragClassName, ...dragProps } = dragHandlers;

  // Purely derived display numbering — questions count Q1, Q2... skipping
  // page breaks; page breaks count their own "Section N" sequence. Neither
  // is stored state, just computed from the props already passed in.
  const questionNumber = allQuestions.slice(0, index + 1).filter((q) => q.type !== "page_break").length;
  const sectionNumber = allQuestions.slice(0, index + 1).filter((q) => q.type === "page_break").length;

  if (question.type === "page_break") {
    return (
      <div className={`el-qsection ${dragClassName}`} {...dragProps}>
        <span className="el-qsection-handle" aria-label="Drag to reorder">
          <GripIcon />
        </span>
        <span className="el-qsection-num">Section {sectionNumber}</span>
        <input
          className="el-qsection-input"
          value={question.label}
          placeholder="Section heading (optional)"
          onChange={(e) => onChange({ ...question, label: e.target.value })}
        />
        <button type="button" className="el-qcard-icon-btn danger" onClick={onRemove} title="Remove page break">
          <TrashIcon />
        </button>
      </div>
    );
  }

  return (
    <div className={`el-qcard ${dragClassName}`} {...dragProps}>
      <div className="el-qcard-head">
        <span className="el-qcard-handle" aria-label="Drag to reorder">
          <GripIcon />
        </span>
        <span className="el-qcard-num">Q{questionNumber}</span>
        <input
          className="el-qcard-label"
          value={question.label}
          placeholder="Question"
          onChange={(e) => onChange({ ...question, label: e.target.value })}
        />
        <select
          className="el-qcard-type"
          value={question.type}
          onChange={(e) => onChangeType(e.target.value as QuestionType)}
        >
          {SWITCHABLE_TYPES.map((t) => (
            <option key={t} value={t}>
              {QUESTION_TYPE_LABELS[t]}
            </option>
          ))}
        </select>
        {question.required ? (
          <span className="el-badge" title="Required answer">
            Required
          </span>
        ) : (
          <span className="el-muted" style={{ fontSize: 12 }}>
            Optional
          </span>
        )}
        <button type="button" className="el-qcard-icon-btn" onClick={onDuplicate} title="Duplicate question">
          <DuplicateIcon />
        </button>
        <button type="button" className="el-qcard-icon-btn danger" onClick={onRemove} title="Remove question">
          <TrashIcon />
        </button>
      </div>

      <div className="el-qcard-body">
        <DescriptionEditor
          description={question.description}
          onChange={(description) => onChange({ ...question, description } as Question)}
        />

        {isSensitive && <span className="el-qsensitive-tag">Special category data</span>}

        {(question.type === "single_choice" || question.type === "multi_choice" || question.type === "ranking") && (
          <div className="flex flex-col gap-1">
            <label className="el-label">Options</label>
            <OptionRows
              options={question.options}
              shape={question.type === "single_choice" ? "radio" : question.type === "multi_choice" ? "checkbox" : "rank"}
              onChange={(options) => onChange({ ...question, options } as Question)}
            />
          </div>
        )}

        {question.type === "number" && (
          <div className="flex gap-3">
            <div className="flex flex-col gap-1">
              <label className="el-label">Min (optional)</label>
              <input
                className="el-input"
                type="number"
                value={question.min ?? ""}
                onChange={(e) =>
                  onChange({ ...question, min: e.target.value === "" ? undefined : Number(e.target.value) } as Question)
                }
                style={{ width: 100 }}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="el-label">Max (optional)</label>
              <input
                className="el-input"
                type="number"
                value={question.max ?? ""}
                onChange={(e) =>
                  onChange({ ...question, max: e.target.value === "" ? undefined : Number(e.target.value) } as Question)
                }
                style={{ width: 100 }}
              />
            </div>
          </div>
        )}

        {question.type === "rating" && (
          <div className="flex flex-col gap-1">
            <label className="el-label">Scale (1 to...)</label>
            <input
              className="el-input"
              type="number"
              min={2}
              max={10}
              value={question.scale}
              onChange={(e) => onChange({ ...question, scale: Math.min(10, Math.max(2, Number(e.target.value) || 5)) })}
              style={{ width: 100 }}
            />
          </div>
        )}

        {question.type === "file_upload" && (
          <div className="flex flex-col gap-1">
            <label className="el-label">Document type</label>
            <select
              className="el-input"
              value={question.documentType}
              onChange={(e) =>
                onChange({ ...question, documentType: e.target.value as "passport" | "id_card" | "other" } as Question)
              }
              style={{ width: 180 }}
            >
              <option value="passport">Passport</option>
              <option value="id_card">ID card</option>
              <option value="other">Other</option>
            </select>
          </div>
        )}

        {isSensitive && (
          <p className="el-muted">
            Answers to this question are stored separately from the rest of the application and require a separate
            consent checkbox on the public form. See GDPR.md.
          </p>
        )}

        <div className="el-qcard-footer">
          <RequiredToggle checked={question.required} onChange={(required) => onChange({ ...question, required } as Question)} />
          <ConditionalVisibilitySection question={question} allQuestions={allQuestions} index={index} onChange={onChange} />
        </div>
      </div>
    </div>
  );
}

export function FormBuilder({
  formId,
  exchangeId,
  initialTitle,
  initialIntroText,
  initialQuestions,
  initialAgeThreshold,
}: {
  formId: string;
  exchangeId: string;
  initialTitle: string;
  initialIntroText: string | null;
  initialQuestions: Question[];
  initialAgeThreshold: number;
}) {
  const [title, setTitle] = useState(initialTitle);
  const [introText, setIntroText] = useState(initialIntroText ?? "");
  const [ageThreshold, setAgeThreshold] = useState(initialAgeThreshold);
  const [questions, setQuestions] = useState<Question[]>(initialQuestions);
  const [saveIndicator, setSaveIndicator] = useState("All changes saved");
  const isFirstRenderRef = useRef(true);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  // Autosave is a side effect of `questions` changing, same pattern (and
  // same reasoning) as SlideBuilder in components/live/slide-builder.tsx.
  useEffect(() => {
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      return;
    }
    saveQuestions(formId, questions);
    setSaveIndicator("✓ Saved!");
    const t = setTimeout(() => setSaveIndicator("All changes saved"), 2000);
    return () => clearTimeout(t);
  }, [questions, formId]);

  function addQuestion(type: QuestionType) {
    setQuestions((prev) => [...prev, createDefaultQuestion(type)]);
  }

  function updateQuestion(index: number, next: Question) {
    setQuestions((prev) => prev.map((q, i) => (i === index ? next : q)));
  }

  function changeQuestionType(index: number, newType: QuestionType) {
    setQuestions((prev) => {
      const q = prev[index];
      const base = createDefaultQuestion(newType);
      const merged = { ...base, id: q.id, label: q.label, required: q.required, description: q.description } as Question;
      if ("options" in q && "options" in merged) {
        (merged as Extract<Question, { options: string[] }>).options = (q as Extract<Question, { options: string[] }>).options;
      }
      const next = prev.map((p, i) => (i === index ? merged : p));
      return clearDanglingVisibleIf(next, q.id, newType);
    });
  }

  function duplicateQuestion(index: number) {
    setQuestions((prev) => {
      const copy = { ...prev[index], id: crypto.randomUUID() };
      const next = [...prev];
      next.splice(index + 1, 0, copy);
      return next;
    });
  }

  function removeQuestion(index: number) {
    setQuestions((prev) => clearDanglingVisibleIf(prev.filter((_, i) => i !== index), prev[index].id));
  }

  function reorderQuestion(from: number, to: number) {
    if (from === to) return;
    setQuestions((prev) => {
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  }

  function dragHandlersFor(index: number) {
    const className = [dragOverIndex === index ? "drag-over" : "", dragIndex === index ? "dragging" : ""]
      .filter(Boolean)
      .join(" ");
    return {
      draggable: true as const,
      onDragStart: () => setDragIndex(index),
      onDragOver: (e: React.DragEvent) => {
        e.preventDefault();
        setDragOverIndex(index);
      },
      onDragLeave: () => setDragOverIndex(null),
      onDrop: () => {
        if (dragIndex !== null) reorderQuestion(dragIndex, index);
        setDragIndex(null);
        setDragOverIndex(null);
      },
      onDragEnd: () => {
        setDragIndex(null);
        setDragOverIndex(null);
      },
      dragClassName: className,
    };
  }

  async function handleSaveDetails() {
    await saveFormDetails(formId, exchangeId, title, introText, ageThreshold);
  }

  // Both states `saveIndicator` can hold ("All changes saved" and the
  // transient "✓ Saved!") represent a saved form — there's no "saving"/
  // error state in this component — so the checkmark is always shown,
  // matching the mockup's persistent "All changes saved" indicator; only
  // the leading glyph is stripped from the text itself to avoid doubling up.
  const saveIndicatorText = saveIndicator.replace(/^✓\s*/, "");

  return (
    <div className="flex flex-col gap-4">
      <div className="el-card flex flex-col gap-3 p-4">
        <div className="flex flex-col gap-1">
          <label className="el-label">Form title</label>
          <input className="el-input" value={title} onChange={(e) => setTitle(e.target.value)} onBlur={handleSaveDetails} />
        </div>
        <div className="flex flex-col gap-1">
          <label className="el-label">Intro text (shown above the form)</label>
          <textarea
            className="el-input"
            rows={2}
            value={introText}
            onChange={(e) => setIntroText(e.target.value)}
            onBlur={handleSaveDetails}
            style={{ height: "auto", padding: "8px 10px" }}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="el-label">Treat applicants under this age (at the exchange&apos;s start date) as minors</label>
          <input
            className="el-input"
            type="number"
            min={1}
            max={25}
            value={ageThreshold}
            onChange={(e) => setAgeThreshold(parseInt(e.target.value) || 18)}
            onBlur={handleSaveDetails}
            style={{ width: 100 }}
          />
        </div>
      </div>

      <div className="el-builder-layout">
        <div className="el-qpalette">
          <div className="el-eyebrow" style={{ marginBottom: 2 }}>
            Add question · drag or click
          </div>
          {QUESTION_GROUPS.map((group) => (
            <div key={group.label} className="el-qpalette-group">
              {group.types.map(({ type, icon, shortLabel, desc }) => (
                <button key={type} type="button" className="el-qpalette-btn" title={desc} onClick={() => addQuestion(type)}>
                  <span className="el-qpalette-icon">{icon}</span>
                  {shortLabel}
                  <span className="el-qpalette-grip" aria-hidden="true">
                    <GripIcon />
                  </span>
                </button>
              ))}
            </div>
          ))}
        </div>

        <div className="el-qmain">
          <div className="flex items-center gap-1" style={{ fontSize: 13, fontWeight: 700, color: "var(--success)" }}>
            <CheckIcon />
            {saveIndicatorText}
          </div>

          {questions.length === 0 ? (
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
                <path d="M8 3h8l4 4v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" />
                <path d="M16 3v4h4" />
                <path d="M9 12h6M9 16h6" />
              </svg>
              <div>
                <p className="el-empty-title">No questions yet</p>
                <p className="el-empty-body">
                  Add a question type from the left. Name, email, and date of birth are always included.
                </p>
              </div>
            </div>
          ) : (
            questions.map((q, i) => (
              <QuestionEditorCard
                key={q.id}
                question={q}
                allQuestions={questions}
                index={i}
                onChange={(next) => updateQuestion(i, next)}
                onRemove={() => removeQuestion(i)}
                onDuplicate={() => duplicateQuestion(i)}
                onChangeType={(newType) => changeQuestionType(i, newType)}
                dragHandlers={dragHandlersFor(i)}
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
}
