// Discriminated union per question "type", same shape/pattern as
// lib/live/types.ts's Slide union. Fixed fields (name, email, date of
// birth, consent checkboxes) are NOT part of this union — they're rendered
// unconditionally by ApplicationFormView and read directly off well-known
// form field names, since they always exist and are never staff-removable.
// Only the staff-configurable extra questions live here.

// A question can be conditionally shown based on a prior question's answer.
// Scoped deliberately to a single equality check against one of the small,
// enumerable-answer question types (yes_no/single_choice/rating) — matching
// against free text or multi-select answers is too fragile to be worth it.
export type VisibleIf = { questionId: string; equals: string };

// Optional help text shown smaller, under the question label — for things
// like "Only numbers, no words" or a long consent/media-release paragraph
// paired with a yes_no acknowledgement below it. Purely display: never
// validated, never stored as part of the answer.
export type Question =
  | {
      id: string;
      type: "short_text";
      label: string;
      description?: string;
      required: boolean;
      placeholder?: string;
      visibleIf?: VisibleIf;
    }
  | {
      id: string;
      type: "long_text";
      label: string;
      description?: string;
      required: boolean;
      placeholder?: string;
      visibleIf?: VisibleIf;
    }
  | {
      id: string;
      type: "single_choice";
      label: string;
      description?: string;
      required: boolean;
      options: string[];
      visibleIf?: VisibleIf;
    }
  | {
      id: string;
      type: "multi_choice";
      label: string;
      description?: string;
      required: boolean;
      options: string[];
      visibleIf?: VisibleIf;
    }
  | { id: string; type: "yes_no"; label: string; description?: string; required: boolean; visibleIf?: VisibleIf }
  | { id: string; type: "date"; label: string; description?: string; required: boolean; visibleIf?: VisibleIf }
  | {
      id: string;
      type: "number";
      label: string;
      description?: string;
      required: boolean;
      min?: number;
      max?: number;
      visibleIf?: VisibleIf;
    }
  | { id: string; type: "phone"; label: string; description?: string; required: boolean; visibleIf?: VisibleIf }
  | {
      id: string;
      type: "rating";
      label: string;
      description?: string;
      required: boolean;
      scale: number;
      visibleIf?: VisibleIf;
    }
  | {
      id: string;
      type: "ranking";
      label: string;
      description?: string;
      required: boolean;
      options: string[];
      visibleIf?: VisibleIf;
    }
  | {
      id: string;
      type: "file_upload";
      label: string;
      description?: string;
      required: boolean;
      documentType: "passport" | "id_card" | "other";
      visibleIf?: VisibleIf;
    }
  | { id: string; type: "dietary"; label: string; description?: string; required: boolean; visibleIf?: VisibleIf }
  | {
      id: string;
      type: "health_accessibility";
      label: string;
      description?: string;
      required: boolean;
      visibleIf?: VisibleIf;
    }
  // A layout marker, not a real question — splits the form into pages for
  // the public view. No answer semantics: not required, never a visibleIf
  // trigger or target, never validated or stored. Carries unused
  // `description`/`visibleIf` fields only so every Question member has a
  // uniform shape (keeps generic code that touches those fields from
  // needing to narrow out this one variant everywhere).
  | {
      id: string;
      type: "page_break";
      label: string;
      description?: string;
      required: boolean;
      visibleIf?: VisibleIf;
    };

export type QuestionType = Question["type"];

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  short_text: "Short text",
  long_text: "Long text / essay",
  single_choice: "Single choice",
  multi_choice: "Multiple choice (checkboxes)",
  yes_no: "Yes / No",
  date: "Date",
  number: "Number",
  phone: "Phone number",
  rating: "Rating scale",
  ranking: "Ranking (drag to order)",
  file_upload: "Document upload",
  dietary: "Dietary restrictions / allergies",
  health_accessibility: "Health / medical / accessibility needs",
  page_break: "Page break",
};

// GDPR Art. 9 special-category data — routed into application_sensitive_data,
// never into the plain `answers` jsonb, and requires its own separate
// consent checkbox on the public form (not covered by the general "I
// agree" consent, which is specifically not valid for this under GDPR).
export const SENSITIVE_TYPES = new Set<QuestionType>(["dietary", "health_accessibility"]);

// Only these question types have a small enough enumerable answer set to be
// usable as a conditional-visibility trigger for another question.
export const CONDITIONAL_TRIGGER_TYPES = new Set<QuestionType>(["yes_no", "single_choice", "rating"]);

export function createDefaultQuestion(type: "short_text"): Extract<Question, { type: "short_text" }>;
export function createDefaultQuestion(type: "long_text"): Extract<Question, { type: "long_text" }>;
export function createDefaultQuestion(type: "single_choice"): Extract<Question, { type: "single_choice" }>;
export function createDefaultQuestion(type: "multi_choice"): Extract<Question, { type: "multi_choice" }>;
export function createDefaultQuestion(type: "yes_no"): Extract<Question, { type: "yes_no" }>;
export function createDefaultQuestion(type: "date"): Extract<Question, { type: "date" }>;
export function createDefaultQuestion(type: "number"): Extract<Question, { type: "number" }>;
export function createDefaultQuestion(type: "phone"): Extract<Question, { type: "phone" }>;
export function createDefaultQuestion(type: "rating"): Extract<Question, { type: "rating" }>;
export function createDefaultQuestion(type: "ranking"): Extract<Question, { type: "ranking" }>;
export function createDefaultQuestion(type: "file_upload"): Extract<Question, { type: "file_upload" }>;
export function createDefaultQuestion(type: "dietary"): Extract<Question, { type: "dietary" }>;
export function createDefaultQuestion(
  type: "health_accessibility",
): Extract<Question, { type: "health_accessibility" }>;
export function createDefaultQuestion(type: "page_break"): Extract<Question, { type: "page_break" }>;
export function createDefaultQuestion(type: QuestionType): Question;
export function createDefaultQuestion(type: QuestionType): Question {
  const id = crypto.randomUUID();
  switch (type) {
    case "short_text":
      return { id, type, label: "", required: true };
    case "long_text":
      return { id, type, label: "", required: true };
    case "single_choice":
      return { id, type, label: "", required: true, options: ["", ""] };
    case "multi_choice":
      return { id, type, label: "", required: false, options: ["", ""] };
    case "yes_no":
      return { id, type, label: "", required: true };
    case "date":
      return { id, type, label: "", required: true };
    case "number":
      return { id, type, label: "", required: true };
    case "phone":
      return { id, type, label: "", required: true };
    case "rating":
      return { id, type, label: "", required: true, scale: 5 };
    case "ranking":
      return { id, type, label: "", required: true, options: ["", ""] };
    case "file_upload":
      return { id, type, label: "", required: true, documentType: "passport" };
    case "dietary":
      return { id, type, label: "Dietary restrictions or allergies", required: false };
    case "health_accessibility":
      return {
        id,
        type,
        label: "Any health, medical, or accessibility needs we should know about?",
        required: false,
      };
    case "page_break":
      return { id, type, label: "", required: false };
  }
}
