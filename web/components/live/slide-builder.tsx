"use client";

import { useEffect, useRef, useState } from "react";
import { createDefaultSlide, type Slide, type SlideType } from "@/lib/live/types";
import { typeName } from "@/lib/live/render";
import { saveSlides, startSession } from "@/lib/actions/live-sessions";

// Same glyphs as components/applications/form-builder.tsx (the other
// "build a list of structured items" screen) so delete affordances and the
// autosave indicator read as the same product, not a separate visual
// language — this screen doesn't import that component, so the icons are
// duplicated locally rather than shared.
function TrashIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 7h16M9 7V4h6v3M6 7l1 13a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-13" />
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

const TEMPLATES: Record<string, { name: string; slides: Slide[] }> = {
  evening: {
    name: "Evening Reflection",
    slides: [
      { ...createDefaultSlide("rating"), question: "How would you rate today overall?" },
      { ...createDefaultSlide("word_cloud"), question: "In one word – how do you feel right now?" },
      { ...createDefaultSlide("open_ended"), question: "What was your personal highlight today?" },
      { ...createDefaultSlide("scale"), question: "I feel prepared for tomorrow (1 = not at all, 10 = very much)" },
      { ...createDefaultSlide("emoji_reaction"), question: "My mood leaving today is..." },
    ],
  },
  icebreaker: {
    name: "Icebreaker",
    slides: [
      {
        ...createDefaultSlide("multiple_choice"),
        question: "Where are you joining from?",
        options: ["Europe – North", "Europe – South", "Europe – East", "Europe – West", "Outside Europe"],
      },
      { ...createDefaultSlide("word_cloud"), question: 'What word comes to mind when you hear "Erasmus+"?' },
      { ...createDefaultSlide("open_ended"), question: "What is one expectation you have for this project?" },
      { ...createDefaultSlide("emoji_reaction"), question: "How excited are you for this project?" },
      { ...createDefaultSlide("spinner"), question: "Random icebreaker: tell us one fun fact about yourself!" },
    ],
  },
  kahoot: {
    name: "Kahoot-Style Game",
    slides: [
      {
        ...createDefaultSlide("speed_quiz"),
        question: 'What does "Erasmus" stand for?',
        options: [
          "European Region Action Scheme for the Mobility of University Students",
          "European Regional Academic Student Mobility Scheme",
        ],
        correct: 0,
      },
      { ...createDefaultSlide("true_false"), question: "The Erasmus programme started in 1987.", correct: "true" },
      {
        ...createDefaultSlide("speed_quiz"),
        question: "In how many countries is Erasmus+ active?",
        options: ["27", "33", "45", "53"],
        correct: 1,
      },
    ],
  },
};

const MODULES: { type: SlideType; icon: string; label: string; desc: string }[] = [
  { type: "multiple_choice", icon: "📊", label: "Multiple Choice", desc: "Vote on options" },
  { type: "word_cloud", icon: "☁️", label: "Word Cloud", desc: "Collect keywords visually" },
  { type: "rating", icon: "⭐", label: "Star Rating", desc: "5 or 10 star scale" },
  { type: "scale", icon: "📏", label: "Scale / NPS", desc: "Agreement scale 1–10" },
  { type: "open_ended", icon: "💬", label: "Open Question", desc: "Free text responses" },
  { type: "emoji_reaction", icon: "😄", label: "Emoji Reaction", desc: "Quick mood check" },
];

const GAME_MODULES: { type: SlideType; icon: string; label: string; desc: string }[] = [
  { type: "quiz", icon: "🏆", label: "Classic Quiz", desc: "Multiple choice with answer" },
  { type: "speed_quiz", icon: "⚡", label: "Speed Quiz", desc: "Kahoot-style with timer & points" },
  { type: "true_false", icon: "✅", label: "True / False", desc: "Quick binary decisions" },
  { type: "ranking", icon: "🔢", label: "Ranking", desc: "Drag items into order" },
  { type: "spinner", icon: "🎯", label: "Random Picker", desc: "Spin wheel to pick someone" },
  { type: "team_pick", icon: "👥", label: "Team Selection", desc: "Capped team picking" },
];

function ModuleButton({
  icon,
  label,
  desc,
  onClick,
}: {
  icon: string;
  label: string;
  desc: string;
  onClick: () => void;
}) {
  return (
    <button type="button" className="module-btn" onClick={onClick}>
      <span className="icon">{icon}</span>
      <div>
        <div className="label">{label}</div>
        <div className="desc">{desc}</div>
      </div>
    </button>
  );
}

function OptionRows({
  options,
  onChange,
  radioName,
  correctIndex,
  onCorrectChange,
}: {
  options: string[];
  onChange: (options: string[]) => void;
  radioName?: string;
  correctIndex?: number;
  onCorrectChange?: (i: number) => void;
}) {
  return (
    <>
      {options.map((o, j) => (
        <div key={j} className="option-row">
          {radioName && (
            <input
              type="radio"
              name={radioName}
              checked={correctIndex === j}
              onChange={() => onCorrectChange?.(j)}
              style={{ accentColor: "var(--accent3)" }}
            />
          )}
          <input
            className="input-field"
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
            className="btn-icon"
            onClick={() => onChange(options.filter((_, k) => k !== j))}
            title="Remove option"
          >
            <TrashIcon />
          </button>
        </div>
      ))}
      <button
        type="button"
        className="btn btn-outline btn-sm"
        onClick={() => onChange([...options, "New option"])}
        style={{ marginTop: ".4rem" }}
      >
        + Add option
      </button>
    </>
  );
}

function SlideEditorCard({
  slide,
  index,
  total,
  onChange,
  onRemove,
  onMove,
}: {
  slide: Slide;
  index: number;
  total: number;
  onChange: (next: Slide) => void;
  onRemove: () => void;
  onMove: (dir: -1 | 1) => void;
}) {
  return (
    <div className="slide-editor">
      <div className="slide-editor-header">
        <span style={{ fontSize: ".9rem", fontWeight: 700 }}>
          Slide {index + 1}{" "}
          <span className="tag" style={{ marginLeft: ".4rem", background: "var(--bg4)", color: "var(--text2)" }}>
            {typeName(slide.type)}
          </span>
        </span>
        <div className="flex gap-1">
          {index > 0 && (
            <button type="button" className="btn btn-outline btn-sm" onClick={() => onMove(-1)}>
              ↑
            </button>
          )}
          {index < total - 1 && (
            <button type="button" className="btn btn-outline btn-sm" onClick={() => onMove(1)}>
              ↓
            </button>
          )}
          <button type="button" className="btn btn-danger btn-sm" onClick={onRemove}>
            Remove
          </button>
        </div>
      </div>

      <div className="form-group">
        <label>Question / prompt</label>
        <input
          className="input-field"
          value={slide.question}
          onChange={(e) => onChange({ ...slide, question: e.target.value })}
        />
      </div>

      {(slide.type === "multiple_choice" || slide.type === "quiz" || slide.type === "speed_quiz") && (
        <>
          <div className="form-group">
            <label>{slide.type === "multiple_choice" ? "Answer options" : "Options (mark the correct one)"}</label>
            <OptionRows
              options={slide.options}
              onChange={(options) => onChange({ ...slide, options } as Slide)}
              radioName={slide.type !== "multiple_choice" ? `correct_${slide.id}` : undefined}
              correctIndex={slide.type !== "multiple_choice" ? slide.correct : undefined}
              onCorrectChange={(i) => onChange({ ...slide, correct: i } as Slide)}
            />
          </div>
          {slide.type === "speed_quiz" && (
            <div className="form-group">
              <label>Timer (seconds)</label>
              <input
                className="input-field"
                type="number"
                min={5}
                max={60}
                value={slide.timer}
                onChange={(e) => onChange({ ...slide, timer: parseInt(e.target.value) || 20 })}
                style={{ width: 120 }}
              />
            </div>
          )}
        </>
      )}

      {slide.type === "word_cloud" && (
        <div className="form-group">
          <label style={{ display: "flex", alignItems: "center", gap: ".5rem", cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={!!slide.multi}
              onChange={(e) => onChange({ ...slide, multi: e.target.checked })}
              style={{ accentColor: "var(--accent)", width: 15, height: 15 }}
            />
            Allow multiple words per response
          </label>
          <p style={{ fontSize: ".78rem", color: "var(--text3)", marginTop: ".3rem" }}>
            {slide.multi
              ? "Participants type several words (comma-separated) in one go; each word is tallied separately in the cloud."
              : "Participants type exactly one word."}
          </p>
        </div>
      )}

      {slide.type === "rating" && (
        <div className="form-group">
          <label>Max stars</label>
          <select
            className="input-field"
            value={slide.max}
            onChange={(e) => onChange({ ...slide, max: parseInt(e.target.value) })}
            style={{ width: 110 }}
          >
            <option value={5}>5 ⭐</option>
            <option value={10}>10 ⭐</option>
          </select>
        </div>
      )}

      {slide.type === "scale" && (
        <div className="form-group flex gap-2">
          <div style={{ flex: 1 }}>
            <label>Min</label>
            <input
              className="input-field"
              type="number"
              value={slide.min}
              onChange={(e) => onChange({ ...slide, min: parseInt(e.target.value) })}
            />
          </div>
          <div style={{ flex: 1 }}>
            <label>Max</label>
            <input
              className="input-field"
              type="number"
              value={slide.max}
              onChange={(e) => onChange({ ...slide, max: parseInt(e.target.value) })}
            />
          </div>
        </div>
      )}

      {slide.type === "true_false" && (
        <div className="form-group">
          <label>Correct answer</label>
          <div className="flex gap-1">
            <label style={{ display: "flex", alignItems: "center", gap: ".4rem", cursor: "pointer" }}>
              <input
                type="radio"
                name={`tf_${slide.id}`}
                checked={slide.correct === "true"}
                onChange={() => onChange({ ...slide, correct: "true" })}
                style={{ accentColor: "var(--accent3)" }}
              />
              True ✅
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: ".4rem", cursor: "pointer", marginLeft: "1rem" }}>
              <input
                type="radio"
                name={`tf_${slide.id}`}
                checked={slide.correct === "false"}
                onChange={() => onChange({ ...slide, correct: "false" })}
                style={{ accentColor: "var(--accent5)" }}
              />
              False ❌
            </label>
          </div>
        </div>
      )}

      {slide.type === "ranking" && (
        <div className="form-group">
          <label>Items to rank</label>
          {slide.items.map((it, j) => (
            <div key={j} className="option-row">
              <span style={{ color: "var(--text3)" }}>☰</span>
              <input
                className="input-field"
                value={it}
                onChange={(e) => {
                  const items = [...slide.items];
                  items[j] = e.target.value;
                  onChange({ ...slide, items });
                }}
                style={{ flex: 1 }}
              />
              <button
                type="button"
                className="btn-icon"
                onClick={() => onChange({ ...slide, items: slide.items.filter((_, k) => k !== j) })}
                title="Remove item"
              >
                <TrashIcon />
              </button>
            </div>
          ))}
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => onChange({ ...slide, items: [...slide.items, "New item"] })}
            style={{ marginTop: ".4rem" }}
          >
            + Add item
          </button>
        </div>
      )}

      {slide.type === "emoji_reaction" && (
        <div className="form-group">
          <label>Emojis (space-separated)</label>
          <input
            className="input-field"
            defaultValue={slide.emojis.join(" ")}
            onBlur={(e) => onChange({ ...slide, emojis: e.target.value.split(" ").filter(Boolean) })}
          />
        </div>
      )}

      {slide.type === "spinner" && (
        <div className="form-group">
          <label>Names (comma-separated)</label>
          <input
            className="input-field"
            defaultValue={slide.names.join(", ")}
            onBlur={(e) =>
              onChange({ ...slide, names: e.target.value.split(",").map((n) => n.trim()).filter(Boolean) })
            }
          />
        </div>
      )}

      {slide.type === "team_pick" && (
        <>
          <div className="form-group">
            <label>Teams</label>
            {slide.teams.map((t, j) => (
              <div key={j} className="option-row">
                <input
                  className="input-field"
                  value={t}
                  onChange={(e) => {
                    const teams = [...slide.teams];
                    teams[j] = e.target.value;
                    onChange({ ...slide, teams });
                  }}
                  style={{ flex: 1 }}
                />
                <button
                  type="button"
                  className="btn-icon"
                  onClick={() => onChange({ ...slide, teams: slide.teams.filter((_, k) => k !== j) })}
                  title="Remove team"
                >
                  <TrashIcon />
                </button>
              </div>
            ))}
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => onChange({ ...slide, teams: [...slide.teams, `Team ${slide.teams.length + 1}`] })}
              style={{ marginTop: ".4rem" }}
            >
              + Add team
            </button>
          </div>
          <div className="form-group">
            <label>Max people per team</label>
            <input
              className="input-field"
              type="number"
              min={1}
              max={20}
              value={slide.maxPerTeam}
              onChange={(e) => onChange({ ...slide, maxPerTeam: parseInt(e.target.value) || 7 })}
              style={{ width: 120 }}
            />
          </div>
        </>
      )}
    </div>
  );
}

export function SlideBuilder({
  sessionId,
  initialSlides,
}: {
  sessionId: string;
  initialSlides: Slide[];
}) {
  const [slides, setSlides] = useState<Slide[]>(initialSlides);
  const [pending, setPending] = useState<"save" | "start" | null>(null);
  const [saveIndicator, setSaveIndicator] = useState("All changes saved");
  const isFirstRenderRef = useRef(true);

  // Persisting is a side effect of `slides` changing, not of the setState call
  // itself — calling the saveSlides server action from inside a setState
  // updater (the previous approach) is impure and can run twice (React may
  // invoke updaters more than once, e.g. under Strict Mode), which was
  // corrupting in-flight edits. An effect is the correct place for this.
  useEffect(() => {
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      return;
    }
    saveSlides(sessionId, slides);
    setSaveIndicator("✓ Saved!");
    const t = setTimeout(() => setSaveIndicator("All changes saved"), 2000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slides, sessionId]);

  function withSlides(updater: (prev: Slide[]) => Slide[]) {
    setSlides(updater);
  }

  function addModule(type: SlideType) {
    withSlides((prev) => [...prev, createDefaultSlide(type)]);
  }

  function addTemplate(key: keyof typeof TEMPLATES) {
    const tpl = TEMPLATES[key];
    withSlides((prev) => [...prev, ...tpl.slides.map((s) => ({ ...s, id: crypto.randomUUID() }))]);
  }

  function updateSlide(index: number, next: Slide) {
    withSlides((prev) => prev.map((s, i) => (i === index ? next : s)));
  }

  function removeSlide(index: number) {
    withSlides((prev) => prev.filter((_, i) => i !== index));
  }

  function moveSlide(index: number, dir: -1 | 1) {
    withSlides((prev) => {
      const target = index + dir;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  function clearSession() {
    if (confirm("Clear all slides from this session?")) withSlides(() => []);
  }

  // Both states `saveIndicator` can hold ("All changes saved" and the
  // transient "✓ Saved!") represent a saved session — there's no "saving"/
  // error state here — so the checkmark is always shown, same reasoning as
  // the equivalent indicator in components/applications/form-builder.tsx;
  // only the leading glyph is stripped from the text itself to avoid
  // doubling up with the rendered <CheckIcon />.
  const saveIndicatorText = saveIndicator.replace(/^✓\s*/, "");

  async function handleStart() {
    if (!slides.length) {
      alert("Add at least one slide before presenting.");
      return;
    }
    setPending("start");
    await saveSlides(sessionId, slides);
    await startSession(sessionId);
  }

  return (
    <div className="builder-body" style={{ minHeight: 0 }}>
      <div className="builder-sidebar">
        <div className="section-label">📊 Polls & Feedback</div>
        {MODULES.map((m) => (
          <ModuleButton key={m.type} icon={m.icon} label={m.label} desc={m.desc} onClick={() => addModule(m.type)} />
        ))}
        <div className="divider" />
        <div className="section-label">🎮 Games & Quizzes</div>
        {GAME_MODULES.map((m) => (
          <ModuleButton key={m.type} icon={m.icon} label={m.label} desc={m.desc} onClick={() => addModule(m.type)} />
        ))}
        <div className="divider" />
        <div className="section-label">📁 Templates</div>
        <ModuleButton icon="🌙" label="Evening Reflection" desc="Daily reflection template" onClick={() => addTemplate("evening")} />
        <ModuleButton icon="👋" label="Icebreaker" desc="Getting to know each other" onClick={() => addTemplate("icebreaker")} />
        <ModuleButton icon="🎮" label="Kahoot-Style Game" desc="Speed quiz competition" onClick={() => addTemplate("kahoot")} />
      </div>

      <div className="builder-main">
        <div className="flex items-center justify-between mb-4">
          <span className="flex items-center gap-1" style={{ fontSize: 13, fontWeight: 700, color: "var(--success)" }}>
            <CheckIcon />
            {saveIndicatorText}
          </span>
          <div className="flex gap-1">
            <button type="button" className="btn btn-outline btn-sm" onClick={clearSession}>
              🗑 Clear
            </button>
            <button type="button" className="btn btn-sm" onClick={handleStart} disabled={pending !== null}>
              {pending === "start" ? "Starting..." : "▶ Go Live"}
            </button>
          </div>
        </div>

        {slides.length === 0 ? (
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
              <rect x="3" y="5" width="18" height="14" rx="1.5" />
              <path d="M7 9h3M7 13h6M3 9h18" />
            </svg>
            <div>
              <p className="el-empty-title">Session is empty</p>
              <p className="el-empty-body">Add a module from the left to get started.</p>
            </div>
          </div>
        ) : (
          slides.map((slide, i) => (
            <SlideEditorCard
              key={slide.id}
              slide={slide}
              index={i}
              total={slides.length}
              onChange={(next) => updateSlide(i, next)}
              onRemove={() => removeSlide(i)}
              onMove={(dir) => moveSlide(i, dir)}
            />
          ))
        )}
      </div>
    </div>
  );
}
