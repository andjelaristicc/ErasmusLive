"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useAutosave } from "@/lib/tools/use-autosave";

type Match = { p1: string | null; p2: string | null; s1: string; s2: string; winner: string | null };
type Phase = "setup" | "draw" | "bracket";
type TTData = {
  phase: Phase;
  players: string[];
  draftPairs: { p1: string; p2: string }[];
  rounds: Match[][];
  currentRound: number;
  roundNames: string[];
};

const DEFAULT_ROUND_NAMES = ["Round 1", "Round of 16", "Quarter-finals", "Semi-finals", "Final"];
const DEFAULT_DATA: TTData = {
  phase: "setup",
  players: Array.from({ length: 32 }, () => ""),
  draftPairs: Array.from({ length: 16 }, () => ({ p1: "", p2: "" })),
  rounds: [],
  currentRound: 0,
  roundNames: DEFAULT_ROUND_NAMES,
};

function buildRoundNames(bracketSize: number): string[] {
  const names: string[] = [];
  let n = bracketSize * 2;
  while (n > 1) {
    if (n === 2) names.push("Final");
    else if (n === 4) names.push("Semi-finals");
    else if (n === 8) names.push("Quarter-finals");
    else names.push("Round of " + n);
    n = Math.floor(n / 2);
  }
  return names;
}

function cascade(rounds: Match[][], roundIdx: number) {
  const next = rounds[roundIdx + 1];
  if (!next) return;
  rounds[roundIdx].forEach((m, i) => {
    if (!m.winner) return;
    const w = m.winner === "__bye__" ? null : m.winner;
    const ni = Math.floor(i / 2);
    const slot = i % 2 === 0 ? "p1" : "p2";
    next[ni][slot] = w;
    const nm = next[ni];
    if (!nm.winner) {
      if (nm.p1 === null && nm.p2 === null) nm.winner = "__bye__";
    }
  });
}

function buildFromPairs(pairs: { p1: string; p2: string }[]): { rounds: Match[][]; roundNames: string[] } {
  let size = 1;
  while (size < pairs.length) size *= 2;
  const padded = [...pairs];
  while (padded.length < size) padded.push({ p1: "BYE", p2: "BYE" });

  const r1: Match[] = padded.map(({ p1, p2 }) => {
    const m: Match = { p1: p1 || "BYE", p2: p2 || "BYE", s1: "", s2: "", winner: null };
    if (m.p1 === "BYE" && m.p2 === "BYE") m.winner = "__bye__";
    else if (m.p1 === "BYE") m.winner = m.p2;
    else if (m.p2 === "BYE") m.winner = m.p1;
    return m;
  });

  const rounds: Match[][] = [r1];
  let mc = size;
  while (mc > 1) {
    mc = Math.floor(mc / 2);
    rounds.push(Array.from({ length: mc }, () => ({ p1: null, p2: null, s1: "", s2: "", winner: null })));
  }

  const roundNames = buildRoundNames(size);
  for (let r = 0; r < rounds.length - 1; r++) cascade(rounds, r);

  return { rounds, roundNames };
}

export function TableTennis({
  instanceId,
  title,
  initialData,
}: {
  instanceId: string;
  title: string;
  initialData: Partial<TTData>;
}) {
  const [data, setData] = useState<TTData>({ ...DEFAULT_DATA, ...initialData });
  const [importText, setImportText] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const saveStatus = useAutosave(instanceId, data);

  const { phase, players, draftPairs, rounds, currentRound, roundNames } = data;

  function resetSetup() {
    setData((prev) => ({ ...prev, rounds: [], currentRound: 0, phase: "setup" }));
  }

  function importNames(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const names = String(ev.target?.result || "")
        .split(/\r?\n/)
        .map((n) => n.trim())
        .filter(Boolean);
      setData((prev) => {
        const next = [...prev.players];
        names.forEach((name, i) => {
          if (i < 32) next[i] = name;
        });
        return { ...prev, players: next };
      });
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  function startDraw() {
    const names = players.map((n) => n.trim()).filter(Boolean);
    if (names.length < 2) {
      alert("Enter at least 2 players first.");
      return;
    }
    setData((prev) => ({ ...prev, phase: "draw" }));
  }

  function loadDrawFromText() {
    const lines = importText
      .trim()
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    setData((prev) => {
      const next = [...prev.draftPairs];
      lines.forEach((line, i) => {
        const parts = line.split(/\s+vs\s+/i);
        if (parts.length < 2) return;
        if (i < next.length) next[i] = { p1: parts[0].trim(), p2: parts[1].trim() };
      });
      return { ...prev, draftPairs: next };
    });
    setImportOpen(false);
  }

  function exportDrawToText() {
    const lines = draftPairs
      .filter((p) => p.p1 || p.p2)
      .map((p) => `${p.p1 || "BYE"} vs ${p.p2 || "BYE"}`);
    const text = lines.join("\n");
    navigator.clipboard?.writeText(text).catch(() => {});
    setImportText(text);
    setImportOpen(true);
  }

  function setDraftSlot(i: number, slot: "p1" | "p2", val: string) {
    setData((prev) => ({
      ...prev,
      draftPairs: prev.draftPairs.map((p, j) => (j === i ? { ...p, [slot]: val } : p)),
    }));
  }

  const duplicateNames = (() => {
    const counts: Record<string, number> = {};
    draftPairs.forEach(({ p1, p2 }) => {
      [p1, p2].forEach((v) => {
        if (v && v !== "BYE") counts[v] = (counts[v] || 0) + 1;
      });
    });
    return new Set(Object.keys(counts).filter((k) => counts[k] > 1));
  })();

  function confirmDraw() {
    let rowCount = 0;
    draftPairs.forEach((p, i) => {
      if (p.p1 || p.p2) rowCount = i + 1;
    });
    if (rowCount === 0) {
      alert("Assign at least one match.");
      return;
    }
    const pairs = draftPairs
      .slice(0, rowCount)
      .map((p) => ({ p1: p.p1 || "BYE", p2: p.p2 || "BYE" }))
      .filter((p) => !(p.p1 === "BYE" && p.p2 === "BYE"));

    const used = new Set<string>();
    for (const { p1, p2 } of pairs) {
      for (const name of [p1, p2]) {
        if (!name || name === "BYE") continue;
        if (used.has(name)) {
          alert(`"${name}" appears in multiple matches. Fix the duplicates before continuing.`);
          return;
        }
        used.add(name);
      }
    }
    startTournament(pairs);
  }

  function generateAuto() {
    const names = players.map((n) => n.trim()).filter(Boolean);
    if (names.length < 2) {
      alert("Enter at least 2 players.");
      return;
    }
    const pairs: { p1: string; p2: string }[] = [];
    for (let i = 0; i < names.length; i += 2) pairs.push({ p1: names[i], p2: names[i + 1] || "BYE" });
    startTournament(pairs);
  }

  function startTournament(pairs: { p1: string; p2: string }[]) {
    const { rounds: nextRounds, roundNames: nextNames } = buildFromPairs(pairs);
    setData((prev) => ({ ...prev, rounds: nextRounds, roundNames: nextNames, currentRound: 0, phase: "bracket" }));
  }

  function setWinner(roundIdx: number, matchIdx: number, playerNum: 1 | 2, s1: string, s2: string) {
    setData((prev) => {
      const next = prev.rounds.map((r) => r.map((m) => ({ ...m })));
      const m = next[roundIdx][matchIdx];
      m.s1 = s1;
      m.s2 = s2;
      m.winner = playerNum === 1 ? m.p1 : m.p2;
      for (let r = roundIdx; r < next.length - 1; r++) cascade(next, r);
      let nextCurrent = prev.currentRound;
      if (next[roundIdx].every((mm) => mm.winner) && roundIdx < prev.roundNames.length - 1) {
        nextCurrent = roundIdx + 1;
      }
      return { ...prev, rounds: next, currentRound: nextCurrent };
    });
  }

  function undoMatch(roundIdx: number, matchIdx: number) {
    setData((prev) => {
      const next = prev.rounds.map((r) => r.map((m) => ({ ...m })));
      const prevWinner = next[roundIdx][matchIdx].winner;
      next[roundIdx][matchIdx].winner = null;
      next[roundIdx][matchIdx].s1 = "";
      next[roundIdx][matchIdx].s2 = "";
      for (let r = roundIdx + 1; r < next.length; r++) {
        next[r].forEach((m) => {
          if (m.p1 === prevWinner) {
            m.p1 = null;
            m.winner = null;
            m.s1 = "";
            m.s2 = "";
          }
          if (m.p2 === prevWinner) {
            m.p2 = null;
            m.winner = null;
            m.s1 = "";
            m.s2 = "";
          }
        });
      }
      return { ...prev, rounds: next, currentRound: roundIdx };
    });
  }

  const round = rounds[currentRound];

  const eliminated: { name: string; round: string }[] = [];
  rounds.forEach((rnd, ri) => {
    rnd.forEach((m) => {
      if (!m.winner || m.winner === "__bye__") return;
      const loser = m.winner === m.p1 ? m.p2 : m.p1;
      if (loser && loser !== "BYE") eliminated.push({ name: loser, round: roundNames[ri] });
    });
  });
  const champion =
    rounds[4]?.[0]?.winner && rounds[4][0].winner !== "__bye__" ? rounds[4][0].winner : null;

  return (
    <div style={{ margin: "-1.5rem" }}>
      <div className="bingo-header">
        <Link href="/tools/table-tennis" className="btn btn-outline btn-sm">
          ← Tournaments
        </Link>
        <h2>{title}</h2>
        <span style={{ fontSize: ".7rem", color: "var(--text3)" }}>
          {saveStatus === "saving" ? "Saving…" : saveStatus === "saved" ? "✓ Saved" : ""}
        </span>
        {phase !== "setup" && (
          <button
            type="button"
            className="btn btn-outline btn-sm"
            style={{ marginLeft: "auto" }}
            onClick={resetSetup}
          >
            ↩ Change Players
          </button>
        )}
      </div>

      {phase === "setup" && (
        <div style={{ maxWidth: 1100, margin: "0 auto", padding: "1.5rem 1.5rem" }}>
          <div className="bingo-step" style={{ display: "block" }}>
            <h3>Enter players</h3>
            <p style={{ fontSize: ".8rem", color: "var(--text2)", marginBottom: ".75rem" }}>
              Fill in names — empty slots become byes (auto-advance). 27 players → leave last 5 empty.
            </p>
            <label
              className="btn btn-outline btn-sm"
              style={{ cursor: "pointer", marginBottom: ".75rem", display: "inline-flex", alignItems: "center", gap: ".4rem" }}
            >
              📄 Import .txt (one name per line)
              <input ref={fileInputRef} type="file" accept=".txt" style={{ display: "none" }} onChange={importNames} />
            </label>
            <div className="tt-player-grid">
              {players.map((p, i) => (
                <div className="tt-player-row" key={i}>
                  <span className="tt-player-num">{i + 1}</span>
                  <input
                    type="text"
                    className="input-field"
                    placeholder={`Player ${i + 1}`}
                    style={{ margin: 0, padding: ".38rem .6rem", fontSize: ".85rem" }}
                    value={p}
                    onChange={(e) =>
                      setData((prev) => ({
                        ...prev,
                        players: prev.players.map((v, j) => (j === i ? e.target.value : v)),
                      }))
                    }
                  />
                </div>
              ))}
            </div>
            <div style={{ display: "flex", gap: ".6rem", marginTop: "1rem" }}>
              <button type="button" className="btn btn-outline" style={{ flex: 1 }} onClick={startDraw}>
                ✋ Manual Draw
              </button>
              <button type="button" className="btn" style={{ flex: 1 }} onClick={generateAuto}>
                🎲 Auto Draw & Start
              </button>
            </div>
          </div>
        </div>
      )}

      {phase === "draw" && (
        <div style={{ maxWidth: 640, margin: "0 auto", padding: "0 1rem 2rem" }}>
          <div className="bingo-step" style={{ display: "block" }}>
            <h3>Draw — assign matchups</h3>
            <p style={{ fontSize: ".8rem", color: "var(--text2)", marginBottom: ".75rem" }}>
              Pick who plays who in Round 1. Leave second slot empty for a bye. Each player can appear only once.
            </p>
            <details
              open={importOpen}
              style={{ marginBottom: ".75rem", border: "1px solid var(--border)", borderRadius: "var(--radius)", padding: ".6rem .75rem", background: "var(--bg2)" }}
            >
              <summary style={{ fontSize: ".78rem", fontWeight: 700, color: "var(--text2)", cursor: "pointer", userSelect: "none" }}>
                📋 Import matchups from text
              </summary>
              <p style={{ fontSize: ".75rem", color: "var(--text3)", margin: ".5rem 0 .4rem" }}>
                One match per line: <code>Player1 vs Player2</code> or <code>Player vs BYE</code>
              </p>
              <textarea
                rows={6}
                style={{ width: "100%", boxSizing: "border-box", fontSize: ".76rem", fontFamily: "monospace", background: "var(--bg3)", border: "1px solid var(--border)", borderRadius: 4, color: "var(--text)", padding: ".4rem .5rem", resize: "vertical" }}
                placeholder={"Nachos vs Nürnberger\nGalaxy vs BYE\nSchäufele vs Rhubarb\n..."}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
              />
              <div style={{ display: "flex", gap: ".5rem", marginTop: ".4rem" }}>
                <button type="button" className="btn btn-sm" onClick={loadDrawFromText}>
                  Apply
                </button>
                <button type="button" className="btn btn-outline btn-sm" onClick={exportDrawToText}>
                  Copy current
                </button>
              </div>
            </details>
            <div style={{ display: "flex", flexDirection: "column", gap: ".4rem" }}>
              {draftPairs.map((pair, i) => (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: ".5rem" }}>
                  <span style={{ fontSize: ".7rem", color: "var(--text3)", minWidth: "3.5rem", flexShrink: 0 }}>
                    Match {i + 1}
                  </span>
                  <select
                    className="input-field"
                    style={{
                      flex: 1,
                      margin: 0,
                      padding: ".36rem .5rem",
                      fontSize: ".84rem",
                      borderColor: pair.p1 && duplicateNames.has(pair.p1) ? "#ef4444" : undefined,
                    }}
                    value={pair.p1}
                    onChange={(e) => setDraftSlot(i, "p1", e.target.value)}
                  >
                    <option value="">— select player —</option>
                    {players
                      .map((p) => p.trim())
                      .filter(Boolean)
                      .map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    <option value="BYE">BYE</option>
                  </select>
                  <span style={{ color: "var(--text3)", fontSize: ".82rem", flexShrink: 0 }}>vs</span>
                  <select
                    className="input-field"
                    style={{
                      flex: 1,
                      margin: 0,
                      padding: ".36rem .5rem",
                      fontSize: ".84rem",
                      borderColor: pair.p2 && duplicateNames.has(pair.p2) ? "#ef4444" : undefined,
                    }}
                    value={pair.p2}
                    onChange={(e) => setDraftSlot(i, "p2", e.target.value)}
                  >
                    <option value="">— select player —</option>
                    {players
                      .map((p) => p.trim())
                      .filter(Boolean)
                      .map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    <option value="BYE">BYE</option>
                  </select>
                </div>
              ))}
            </div>
            <button type="button" className="btn" style={{ marginTop: "1rem", width: "100%" }} onClick={confirmDraw}>
              ✓ Confirm Draw & Start Tournament
            </button>
          </div>
        </div>
      )}

      {phase === "bracket" && (
        <div>
          <div id="tt-round-tabs">
            {roundNames.map((name, i) => {
              const active = i === currentRound;
              const done = rounds[i]?.every((m) => m.winner);
              const avail = i === 0 || rounds[i - 1]?.every((m) => m.winner);
              return (
                <button
                  key={name}
                  type="button"
                  className={`btn btn-sm ${active ? "" : "btn-outline"}`}
                  disabled={!avail}
                  style={!avail ? { opacity: 0.35 } : undefined}
                  onClick={() => setData((prev) => ({ ...prev, currentRound: i }))}
                >
                  {name}
                  {done ? " ✓" : ""}
                </button>
              );
            })}
          </div>

          <div id="tt-matches">
            <h3 style={{ marginBottom: ".5rem" }}>{roundNames[currentRound]}</h3>
            {round?.map((m, i) => {
              if (m.p1 === null && m.p2 === null && m.winner === "__bye__") return null;
              if (m.p1 === "BYE" && m.p2 === "BYE") return null;

              if (m.p1 === "BYE" || m.p2 === "BYE" || m.winner === "__bye__") {
                const adv = m.p1 !== "BYE" && m.p1 ? m.p1 : m.p2;
                return (
                  <div className="tt-bye-match" key={i}>
                    <span style={{ fontSize: ".75rem", color: "var(--text3)" }}>Match {i + 1}</span>
                    <span className="tt-pname tt-won" style={{ flex: 1 }}>
                      {adv || "—"}
                    </span>
                    <span style={{ fontSize: ".72rem", color: "var(--text3)" }}>BYE — auto-advance</span>
                  </div>
                );
              }

              const p1 = m.p1 || "—";
              const p2 = m.p2 || "—";
              const waiting = m.p1 === null || m.p2 === null;
              const done = !!m.winner;
              const w = m.winner;

              return (
                <div className={`tt-match ${done ? "tt-done" : ""}`} key={i}>
                  <div style={{ fontSize: ".7rem", color: "var(--text3)", marginBottom: ".1rem" }}>Match {i + 1}</div>
                  <div className="tt-match-row">
                    <span className={`tt-pname ${w === m.p1 ? "tt-won" : w ? "tt-lost" : ""}`}>{p1}</span>
                    <input
                      type="number"
                      min={0}
                      className="tt-score"
                      value={m.s1}
                      placeholder="0"
                      disabled={done || waiting}
                      onChange={(e) => {
                        const s1 = e.target.value;
                        setData((prev) => {
                          const next = prev.rounds.map((r) => r.map((mm) => ({ ...mm })));
                          next[currentRound][i].s1 = s1;
                          return { ...prev, rounds: next };
                        });
                      }}
                    />
                  </div>
                  <div className="tt-vsep">vs</div>
                  <div className="tt-match-row">
                    <span className={`tt-pname ${w === m.p2 ? "tt-won" : w ? "tt-lost" : ""}`}>{p2}</span>
                    <input
                      type="number"
                      min={0}
                      className="tt-score"
                      value={m.s2}
                      placeholder="0"
                      disabled={done || waiting}
                      onChange={(e) => {
                        const s2 = e.target.value;
                        setData((prev) => {
                          const next = prev.rounds.map((r) => r.map((mm) => ({ ...mm })));
                          next[currentRound][i].s2 = s2;
                          return { ...prev, rounds: next };
                        });
                      }}
                    />
                  </div>
                  {done ? (
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <span style={{ fontSize: ".8rem", color: "#34d399", fontWeight: 700 }}>🏆 {w} wins</span>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => undoMatch(currentRound, i)}>
                        ↩ Undo
                      </button>
                    </div>
                  ) : waiting ? (
                    <p style={{ fontSize: ".78rem", color: "var(--text3)" }}>Waiting for previous round…</p>
                  ) : (
                    <div style={{ display: "flex", gap: ".5rem", flexWrap: "wrap" }}>
                      <button
                        type="button"
                        className="btn btn-sm"
                        style={{ flex: 1 }}
                        onClick={() => setWinner(currentRound, i, 1, m.s1, m.s2)}
                      >
                        ✓ {p1} wins
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        style={{ flex: 1 }}
                        onClick={() => setWinner(currentRound, i, 2, m.s1, m.s2)}
                      >
                        ✓ {p2} wins
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {(eliminated.length > 0 || champion) && (
            <div id="tt-summary">
              <div className="bingo-step" style={{ marginTop: "1rem" }}>
                {champion && (
                  <div
                    style={{
                      textAlign: "center",
                      padding: "1.25rem",
                      background: "linear-gradient(135deg,rgba(251,191,36,.12),rgba(251,191,36,.04))",
                      border: "1px solid rgba(251,191,36,.35)",
                      borderRadius: 12,
                      marginBottom: "1rem",
                    }}
                  >
                    <div style={{ fontSize: "2.2rem" }}>🏆</div>
                    <div style={{ fontSize: "1.25rem", fontWeight: 900, color: "#fbbf24", margin: ".25rem 0" }}>{champion}</div>
                    <div style={{ fontSize: ".78rem", color: "var(--text2)" }}>Champion</div>
                  </div>
                )}
                {eliminated.length > 0 && (
                  <>
                    <h3 style={{ marginBottom: ".65rem" }}>Out of tournament</h3>
                    <div style={{ display: "flex", flexDirection: "column", gap: ".3rem" }}>
                      {[...eliminated].reverse().map((e, i) => (
                        <div
                          key={i}
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            fontSize: ".83rem",
                            padding: ".35rem .55rem",
                            borderRadius: 6,
                            background: "rgba(255,255,255,.03)",
                          }}
                        >
                          <span>{e.name}</span>
                          <span style={{ color: "var(--text3)" }}>{e.round}</span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
