// All 12 slide types from the legacy index.html, same fields, same semantics.
// Response values are always plain strings (legacy stored `String(value).trim()`
// into Firebase for every type, including booleans/numbers/ranking-as-JSON) —
// keeping that convention here means the scoring/tally logic below can be a
// near-verbatim port instead of a translation.

export type Slide =
  | { id: string; type: "multiple_choice"; question: string; options: string[] }
  | { id: string; type: "quiz"; question: string; options: string[]; correct: number }
  | {
      id: string;
      type: "speed_quiz";
      question: string;
      options: string[];
      correct: number;
      timer: number;
    }
  | { id: string; type: "true_false"; question: string; correct: "true" | "false" }
  | { id: string; type: "word_cloud"; question: string; multi?: boolean }
  | { id: string; type: "rating"; question: string; max: number }
  | { id: string; type: "scale"; question: string; min: number; max: number }
  | { id: string; type: "open_ended"; question: string }
  | { id: string; type: "emoji_reaction"; question: string; emojis: string[] }
  | { id: string; type: "ranking"; question: string; items: string[] }
  | { id: string; type: "spinner"; question: string; names: string[] }
  | { id: string; type: "team_pick"; question: string; teams: string[]; maxPerTeam: number };

export type SlideType = Slide["type"];

export const SLIDE_TYPE_LABELS: Record<SlideType, string> = {
  multiple_choice: "Multiple choice",
  quiz: "Quiz",
  speed_quiz: "Speed quiz",
  true_false: "True / False",
  word_cloud: "Word cloud",
  rating: "Rating (stars)",
  scale: "Scale",
  open_ended: "Open ended",
  emoji_reaction: "Emoji reaction",
  ranking: "Ranking",
  spinner: "Spinner wheel",
  team_pick: "Team pick",
};

export const SCORED_TYPES = new Set<SlideType>(["quiz", "speed_quiz", "true_false"]);

export function createDefaultSlide(type: "multiple_choice"): Extract<Slide, { type: "multiple_choice" }>;
export function createDefaultSlide(type: "quiz"): Extract<Slide, { type: "quiz" }>;
export function createDefaultSlide(type: "speed_quiz"): Extract<Slide, { type: "speed_quiz" }>;
export function createDefaultSlide(type: "true_false"): Extract<Slide, { type: "true_false" }>;
export function createDefaultSlide(type: "word_cloud"): Extract<Slide, { type: "word_cloud" }>;
export function createDefaultSlide(type: "rating"): Extract<Slide, { type: "rating" }>;
export function createDefaultSlide(type: "scale"): Extract<Slide, { type: "scale" }>;
export function createDefaultSlide(type: "open_ended"): Extract<Slide, { type: "open_ended" }>;
export function createDefaultSlide(type: "emoji_reaction"): Extract<Slide, { type: "emoji_reaction" }>;
export function createDefaultSlide(type: "ranking"): Extract<Slide, { type: "ranking" }>;
export function createDefaultSlide(type: "spinner"): Extract<Slide, { type: "spinner" }>;
export function createDefaultSlide(type: "team_pick"): Extract<Slide, { type: "team_pick" }>;
export function createDefaultSlide(type: SlideType): Slide;
export function createDefaultSlide(type: SlideType): Slide {
  const id = crypto.randomUUID();
  switch (type) {
    case "multiple_choice":
      return { id, type, question: "", options: ["", ""] };
    case "quiz":
      return { id, type, question: "", options: ["", ""], correct: 0 };
    case "speed_quiz":
      return { id, type, question: "", options: ["", ""], correct: 0, timer: 20 };
    case "true_false":
      return { id, type, question: "", correct: "true" };
    case "word_cloud":
      return { id, type, question: "" };
    case "rating":
      return { id, type, question: "", max: 5 };
    case "scale":
      return { id, type, question: "", min: 1, max: 10 };
    case "open_ended":
      return { id, type, question: "" };
    case "emoji_reaction":
      return { id, type, question: "", emojis: ["😄", "😐", "😔", "🔥"] };
    case "ranking":
      return { id, type, question: "", items: ["", ""] };
    case "spinner":
      return { id, type, question: "", names: ["", ""] };
    case "team_pick":
      return { id, type, question: "", teams: ["", ""], maxPerTeam: 7 };
  }
}

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // excludes 0/O/1/I — same as legacy

export function generateSessionCode(length = 6): string {
  let code = "";
  for (let i = 0; i < length; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}
