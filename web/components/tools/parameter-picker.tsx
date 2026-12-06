"use client";

import { useState } from "react";
import Link from "next/link";
import { useAutosave } from "@/lib/tools/use-autosave";

// Two decorative per-group accent colors, drawn from the shared --chart-1..6
// categorical palette (globals.css) rather than one-off hex values, so this
// matches the same hues used for options/teams elsewhere in Live Tools.
const PP_COLORS = ["var(--chart-2)", "var(--chart-3)"];

type PPState = {
  words: [string[], string[]];
  order: [number[], number[]];
};

const DEFAULT_STATE: PPState = {
  words: [
    ["", "", "", "", ""],
    ["", "", "", "", ""],
  ],
  order: [
    [0, 1, 2, 3, 4],
    [0, 1, 2, 3, 4],
  ],
};

export function ParameterPicker({
  instanceId,
  title,
  initialData,
}: {
  instanceId: string;
  title: string;
  initialData: Partial<PPState>;
}) {
  const [state, setState] = useState<PPState>({
    words: initialData.words ?? DEFAULT_STATE.words,
    order: initialData.order ?? DEFAULT_STATE.order,
  });
  const [flipped, setFlipped] = useState<[boolean[], boolean[]]>([
    [false, false, false, false, false],
    [false, false, false, false, false],
  ]);
  const saveStatus = useAutosave(instanceId, state);

  function onWordInput(g: 0 | 1, i: number, val: string) {
    setState((prev) => {
      const words = [...prev.words] as [string[], string[]];
      words[g] = [...words[g]];
      words[g][i] = val;
      return { ...prev, words };
    });
  }

  function toggleCard(g: 0 | 1, cardPos: number) {
    setFlipped((prev) => {
      const next = [...prev] as [boolean[], boolean[]];
      next[g] = [...next[g]];
      next[g][cardPos] = !next[g][cardPos];
      return next;
    });
  }

  function resetAll() {
    setFlipped([
      [false, false, false, false, false],
      [false, false, false, false, false],
    ]);
  }

  function shuffleGroup(g: 0 | 1) {
    setState((prev) => {
      const arr = [...prev.order[g]];
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      const order = [...prev.order] as [number[], number[]];
      order[g] = arr;
      return { ...prev, order };
    });
    setFlipped((prev) => {
      const next = [...prev] as [boolean[], boolean[]];
      next[g] = [false, false, false, false, false];
      return next;
    });
  }

  function renderGroup(g: 0 | 1) {
    const color = PP_COLORS[g];
    return (
      <div className="pp-set-box" key={g}>
        <div style={{ display: "flex", alignItems: "center", marginBottom: ".9rem" }}>
          <div className="pp-set-title" style={{ color, marginBottom: 0 }}>
            Parameters {g + 1}
          </div>
          <button
            type="button"
            className="btn btn-outline btn-sm pp-reset-btn"
            style={{ marginLeft: "auto", fontSize: ".73rem" }}
            onClick={() => shuffleGroup(g)}
          >
            🔀 Shuffle
          </button>
        </div>
        <div>
          {state.words[g].map((w, i) => (
            <div className="pp-word-input" key={i}>
              <span className="pp-word-num">{i + 1}</span>
              <input
                className="input-field"
                style={{ margin: 0, padding: ".45rem .7rem", fontSize: ".85rem" }}
                placeholder={`Word ${i + 1}`}
                value={w}
                onChange={(e) => onWordInput(g, i, e.target.value)}
              />
            </div>
          ))}
        </div>
        <div className="pp-cards-row">
          {state.order[g].map((wordIdx, cardPos) => {
            const w = state.words[g][wordIdx] || "?";
            const isFlipped = flipped[g][cardPos];
            return (
              <div className="pp-card-wrap" key={cardPos} onClick={() => toggleCard(g, cardPos)}>
                <div className={`pp-card${isFlipped ? " flipped" : ""}`}>
                  <div className="pp-card-face pp-card-front">
                    <span style={{ color }}>{cardPos + 1}</span>
                  </div>
                  <div className="pp-card-face pp-card-back" style={{ background: color }}>
                    {w}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div style={{ margin: "-1.5rem" }}>
      <div className="bingo-header">
        <Link href="/tools/parameter-picker" className="btn btn-outline btn-sm">
          ← Parameter Pickers
        </Link>
        <h2>{title}</h2>
        <span style={{ fontSize: ".7rem", color: "var(--text3)" }}>
          {saveStatus === "saving" ? "Saving…" : saveStatus === "saved" ? "✓ Saved" : ""}
        </span>
        <button
          type="button"
          className="btn btn-outline btn-sm pp-reset-btn"
          style={{ marginLeft: "auto" }}
          onClick={resetAll}
        >
          ↺ Reset cards
        </button>
      </div>
      <div className="pp-grid">
        {renderGroup(0)}
        {renderGroup(1)}
      </div>
    </div>
  );
}
