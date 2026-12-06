import { QUESTION_TYPE_LABELS, SENSITIVE_TYPES, type Question } from "@/lib/applications/types";
import type { Json } from "@/types/database.types";

/**
 * Formats one answer for a table/CSV cell. Never returns real
 * dietary/health_accessibility content — every access to that data is
 * logged per-application (see GDPR.md), so it can't be included in a bulk
 * view. `file_upload` answers aren't in `answers` at all (they live in
 * `application_documents`), so callers render those separately.
 */
export function formatAnswerForDisplay(question: Question, value: Json | undefined): string {
  if (SENSITIVE_TYPES.has(question.type)) {
    return value != null && value !== "" ? "(sensitive — view individually)" : "";
  }
  if (question.type === "file_upload") return "";
  if (value == null || value === "") return "";
  if (Array.isArray(value)) return value.map(String).join("; ");
  return String(value);
}

/** One CSV/table column per real question, with de-duplicated headers. */
export function buildQuestionColumns(questions: Question[]): { id: string; header: string }[] {
  const seen = new Map<string, number>();
  const columns: { id: string; header: string }[] = [];
  for (const q of questions) {
    if (q.type === "page_break") continue;
    const base = q.label || QUESTION_TYPE_LABELS[q.type];
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    columns.push({ id: q.id, header: count === 0 ? base : `${base} (${count + 1})` });
  }
  return columns;
}
