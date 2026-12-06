// Ported near-verbatim from legacy index.html's renderLiveChart/typeName/getColors
// (see lib/actions/live-sessions.ts and components/live/*.tsx for the rest of
// the port). Response values are always plain strings, same as legacy.
import type { Slide } from "@/lib/live/types";

export type LiveResponse = {
  participant_name: string;
  value: string;
  points: number | null;
};

// Six-color categorical palette for distinguishing options/teams/words in
// bar charts, word clouds, team-pick cards and the spinner wheel. Mirrors
// --chart-1..6 in globals.css ("Live Tools runtime (Transit)" section) —
// keep both in sync if either changes. Deliberately not the legacy neon
// rainbow and not a reuse of --success/--warning/--error (which would
// make an arbitrary option read as semantic feedback); these are new
// hues in the same dark, muted, jewel-tone family as the Transit accent
// tokens. Cycles via modulo for slide types with more than 6 options.
export function getColors(): string[] {
  return [
    "#b0125b", // raspberry (brand accent)
    "#3a5a8c", // slate blue
    "#1f7a7a", // teal
    "#9c7a1f", // mustard gold
    "#6b7d2f", // olive
    "#6b4fa0", // violet
  ];
}

export function typeName(t: Slide["type"]): string {
  const m: Record<string, string> = {
    multiple_choice: "Poll",
    quiz: "Quiz",
    word_cloud: "Word Cloud",
    rating: "Star Rating",
    open_ended: "Open Question",
    scale: "Scale",
    speed_quiz: "Speed Quiz",
    true_false: "True / False",
    ranking: "Ranking",
    emoji_reaction: "Emoji Reaction",
    spinner: "Random Picker",
    team_pick: "Team Selection",
  };
  return m[t] || t;
}

export function escHtml(s: string): string {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Ported from legacy: anonymous sessions mask the display name everywhere results are shown, while still storing the real name internally. */
export function displayName(name: string, anonymous: boolean): string {
  return anonymous ? "Anonymous" : name || "?";
}

/** Faithful port of legacy's renderLiveChart(). knownWords is mutated in place (word_cloud animation tracking). */
export function renderLiveChart(
  slide: Slide,
  answers: LiveResponse[],
  knownWords: Set<string>,
  anonymous = false,
): string {
  const count = answers.length;
  if (!count) {
    return `<div style="color:var(--text3);font-size:.85rem;text-align:center;padding:1rem">⏳ No responses yet</div>`;
  }
  const colors = getColors();

  if (slide.type === "multiple_choice" || slide.type === "quiz" || slide.type === "speed_quiz") {
    const tally: Record<string, number> = {};
    slide.options.forEach((o) => (tally[o] = 0));
    answers.forEach((a) => {
      if (tally[a.value] !== undefined) tally[a.value]++;
    });
    const max = Math.max(...Object.values(tally), 1);
    const rows = slide.options
      .map((o, i) => {
        const n = tally[o] || 0;
        const pct = Math.round((n / max) * 100);
        const isCorrect = slide.type !== "multiple_choice" && i === slide.correct;
        return `<div class="bar-row"><div class="bar-label" style="${isCorrect ? "color:var(--accent3)" : ""}">${isCorrect ? "✓ " : ""}${escHtml(o)}</div><div class="bar-track"><div class="bar-fill" style="width:${pct}%;background:${colors[i % colors.length]}">${n || ""}</div></div><div class="bar-count">${n}</div></div>`;
      })
      .join("");
    return `<div class="bar-chart">${rows}</div><div style="margin-top:.6rem;font-size:.78rem;color:var(--text3)">${count} response${count !== 1 ? "s" : ""}</div>`;
  }

  if (slide.type === "true_false") {
    const t = answers.filter((a) => a.value === "true").length;
    const f = answers.filter((a) => a.value === "false").length;
    const max = Math.max(t, f, 1);
    return `<div class="bar-chart">
      <div class="bar-row"><div class="bar-label" style="color:var(--accent3)">✅ True</div><div class="bar-track"><div class="bar-fill" style="width:${Math.round((t / max) * 100)}%;background:var(--accent3)">${t || ""}</div></div><div class="bar-count">${t}</div></div>
      <div class="bar-row"><div class="bar-label" style="color:var(--accent5)">❌ False</div><div class="bar-track"><div class="bar-fill" style="width:${Math.round((f / max) * 100)}%;background:var(--accent5)">${f || ""}</div></div><div class="bar-count">${f}</div></div>
    </div><div style="margin-top:.6rem;font-size:.78rem;color:var(--text3)">${count} response${count !== 1 ? "s" : ""} · Correct: ${slide.correct === "true" ? "True ✅" : "False ❌"}</div>`;
  }

  if (slide.type === "word_cloud") {
    const freq: Record<string, number> = {};
    const clean = (raw: string) =>
      raw
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9àáâãäåæçèéêëìíîïðñòóôõöøùúûüýþÿа-яёÀ-ɏ]/gi, "")
        .trim();
    answers.forEach((a) => {
      const raw = a.value || "";
      // Multi-word mode: each comma/newline-separated word in one submission
      // tallies on its own, same as if they'd been separate answers.
      const words = slide.multi ? raw.split(/[,\n]+/).map(clean).filter(Boolean) : [clean(raw)].filter(Boolean);
      words.forEach((w) => (freq[w] = (freq[w] || 0) + 1));
    });
    const sorted = Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 80);
    if (!sorted.length) {
      return `<div style="color:var(--text3);font-size:.85rem;text-align:center;padding:1rem">⏳ No responses yet</div>`;
    }
    const mx = sorted[0][1];
    const n = sorted.length;
    const maxEm = n > 40 ? 1.6 : n > 20 ? 2.0 : n > 10 ? 2.6 : 3.2;
    const minEm = n > 40 ? 0.65 : n > 20 ? 0.72 : 0.8;
    const tags = sorted
      .map(([w, cnt], i) => {
        const em = (minEm + (cnt / mx) * (maxEm - minEm)).toFixed(2);
        const anim = knownWords.has(w) ? "" : "animation:wordPop .5s cubic-bezier(.34,1.56,.64,1);";
        return `<span style="display:inline-block;font-size:${em}em;color:${colors[i % colors.length]};font-weight:700;padding:.06em .18em;${anim}line-height:1.2;max-width:100%;overflow-wrap:break-word;word-break:break-word">${escHtml(w)}${cnt > 1 ? `<span style="font-size:.44em;color:var(--text3)"> ×${cnt}</span>` : ""}</span>`;
      })
      .join("");
    sorted.forEach(([w]) => knownWords.add(w));
    return `<div style="display:flex;flex-wrap:wrap;gap:.08rem .4rem;justify-content:center;align-items:center;width:100%;padding:.4rem 0;overflow:hidden">${tags}</div>
    <div style="font-size:.72rem;color:var(--text3);margin-top:.3rem;text-align:center">${count} response${count !== 1 ? "s" : ""} · ${sorted.length} unique word${sorted.length !== 1 ? "s" : ""}</div>`;
  }

  if (slide.type === "rating") {
    const mx = slide.max || 5;
    const tally = Array(mx + 1).fill(0);
    answers.forEach((a) => {
      const v = parseInt(a.value);
      if (v >= 1 && v <= mx) tally[v]++;
    });
    const avg = answers.reduce((sum, a) => sum + parseInt(a.value || "0"), 0) / count;
    const mxT = Math.max(...tally.slice(1), 1);
    const rows = Array.from({ length: mx }, (_, i) => {
      const n = tally[i + 1] || 0;
      const lbl = mx <= 5 ? "⭐".repeat(i + 1) : `⭐ ${i + 1}`;
      return `<div class="bar-row"><div class="bar-label">${lbl}</div><div class="bar-track"><div class="bar-fill" style="width:${Math.round((n / mxT) * 100)}%;background:${colors[i % colors.length]}">${n || ""}</div></div><div class="bar-count">${n}</div></div>`;
    }).join("");
    return `<div class="bar-chart">${rows}</div><div style="margin-top:.6rem;font-size:.85rem;color:var(--text2)">Avg ${avg.toFixed(1)} ⭐ · ${count} response${count !== 1 ? "s" : ""}</div>`;
  }

  if (slide.type === "scale") {
    const tally: Record<number, number> = {};
    for (let i = slide.min; i <= slide.max; i++) tally[i] = 0;
    answers.forEach((a) => {
      const v = parseInt(a.value);
      if (tally[v] !== undefined) tally[v]++;
    });
    const avg = answers.reduce((sm, a) => sm + parseInt(a.value || "0"), 0) / count;
    const mx = Math.max(...Object.values(tally), 1);
    const rows = Object.entries(tally)
      .map(([v, n], i) => `<div class="bar-row"><div class="bar-label">${v}</div><div class="bar-track"><div class="bar-fill" style="width:${Math.round((n / mx) * 100)}%;background:${colors[i % colors.length]}">${n || ""}</div></div><div class="bar-count">${n}</div></div>`)
      .join("");
    return `<div class="bar-chart">${rows}</div><div style="margin-top:.6rem;font-size:.85rem;color:var(--text2)">Avg ${avg.toFixed(1)} · ${count} response${count !== 1 ? "s" : ""}</div>`;
  }

  if (slide.type === "open_ended") {
    const bubbles = [...answers]
      .reverse()
      .map((a) => `<div class="response-bubble"><strong style="color:var(--accent2);font-size:.78rem">${escHtml(displayName(a.participant_name, anonymous))}:</strong> ${escHtml(a.value || "")}</div>`)
      .join("");
    return `<div class="response-bubbles">${bubbles}</div><div style="margin-top:.6rem;font-size:.78rem;color:var(--text3)">${count} response${count !== 1 ? "s" : ""}</div>`;
  }

  if (slide.type === "emoji_reaction") {
    const freq: Record<string, number> = {};
    slide.emojis.forEach((e) => (freq[e] = 0));
    answers.forEach((a) => {
      if (freq[a.value] !== undefined) freq[a.value]++;
    });
    const mx = Math.max(...Object.values(freq), 1);
    const rows = Object.entries(freq)
      .map(([e, n], i) => `<div class="bar-row"><div class="bar-label">${e}</div><div class="bar-track"><div class="bar-fill" style="width:${Math.round((n / mx) * 100)}%;background:${colors[i % colors.length]}">${n || ""}</div></div><div class="bar-count">${n}</div></div>`)
      .join("");
    return `<div class="bar-chart">${rows}</div><div style="margin-top:.6rem;font-size:.78rem;color:var(--text3)">${count} response${count !== 1 ? "s" : ""}</div>`;
  }

  if (slide.type === "ranking") {
    const rankTotals: Record<string, number> = {};
    slide.items.forEach((it) => (rankTotals[it] = 0));
    answers.forEach((a) => {
      try {
        const ranked: string[] = JSON.parse(a.value);
        ranked.forEach((it, pos) => {
          if (rankTotals[it] !== undefined) rankTotals[it] += slide.items.length - pos;
        });
      } catch {
        /* ignore malformed */
      }
    });
    const sorted = Object.entries(rankTotals).sort((a, b) => b[1] - a[1]);
    const mx = sorted[0]?.[1] || 1;
    return `<div class="bar-chart">${sorted.map(([it, sc], i) => `<div class="bar-row"><div class="bar-label">${escHtml(it)}</div><div class="bar-track"><div class="bar-fill" style="width:${Math.round((sc / mx) * 100)}%;background:${colors[i % colors.length]}">${sc || ""}</div></div><div class="bar-count">${sc}</div></div>`).join("")}</div><div style="margin-top:.6rem;font-size:.78rem;color:var(--text3)">${count} response${count !== 1 ? "s" : ""}</div>`;
  }

  if (slide.type === "spinner") {
    return `<div style="color:var(--text2);font-size:.9rem;text-align:center;padding:.5rem">🎯 Spin tool active on presenter screen</div>`;
  }

  if (slide.type === "team_pick") {
    const maxPerTeam = slide.maxPerTeam || 7;
    const lastByToken: Record<string, LiveResponse> = {};
    answers.forEach((a) => {
      const tok = a.participant_name || "";
      if (!tok || !a.value) return;
      lastByToken[tok] = a;
    });
    const effective = Object.values(lastByToken);
    const tally: Record<string, number> = {};
    const members: Record<string, string[]> = {};
    slide.teams.forEach((t) => {
      tally[t] = 0;
      members[t] = [];
    });
    effective.forEach((a) => {
      if (a.value && tally[a.value] !== undefined) {
        tally[a.value]++;
        const nm = displayName(a.participant_name, anonymous);
        if (!members[a.value].includes(nm)) {
          members[a.value].push(nm);
        }
      }
    });
    const teamCount = effective.length;
    const cards = slide.teams
      .map((team, i) => {
        const n = tally[team] || 0;
        const full = n >= maxPerTeam;
        const pct = Math.round((n / maxPerTeam) * 100);
        const memberStr = members[team].length ? members[team].join(", ") : "—";
        return `<div style="background:var(--bg3);border-radius:var(--radius);padding:.75rem;border:1px solid ${full ? "var(--accent3)" : "var(--border)"}">
        <div style="display:flex;align-items:center;gap:.5rem;margin-bottom:.3rem">
          <span style="font-size:.88rem;font-weight:700;color:${colors[i % colors.length]}">${escHtml(team)}</span>
          <span style="font-size:.73rem;color:${full ? "var(--accent3)" : "var(--text3)"};margin-left:auto;font-weight:700">${n}/${maxPerTeam}${full ? " ✓" : ""}</span>
        </div>
        <div class="bar-track" style="height:6px;margin-bottom:.4rem"><div class="bar-fill" style="width:${pct}%;background:${colors[i % colors.length]};border-radius:3px"></div></div>
        <div style="font-size:.72rem;color:var(--text2);line-height:1.35">${escHtml(memberStr)}</div>
      </div>`;
      })
      .join("");
    return `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(148px,1fr));gap:.55rem">${cards}</div>
      <div style="margin-top:.6rem;font-size:.78rem;color:var(--text3)">${teamCount} total selection${teamCount !== 1 ? "s" : ""}</div>`;
  }

  return `<div style="color:var(--text2)">${count} responses received</div>`;
}

/** Ported from legacy's renderSimpleResult() raw-rows section — one line per respondent, newest first. */
export function renderResponseRows(slide: Slide, answers: LiveResponse[], anonymous: boolean): string {
  const rows = [...answers]
    .reverse()
    .map((a) => {
      const name = displayName(a.participant_name, anonymous);
      let val = a.value || "";
      if (slide.type === "ranking") {
        try {
          val = (JSON.parse(val) as string[]).join(" → ");
        } catch {
          /* ignore malformed */
        }
      }
      return `<div style="display:flex;gap:.5rem;padding:.3rem 0;border-bottom:1px solid var(--border)">
        <span style="font-size:.72rem;font-weight:700;color:var(--accent2);flex-shrink:0;width:5.5rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding-top:.1rem">${escHtml(name)}</span>
        <span style="font-size:.82rem;color:var(--text);word-break:break-word;flex:1">${escHtml(val)}</span>
      </div>`;
    })
    .join("");
  return `<div style="max-height:280px;overflow-y:auto;scrollbar-width:thin">${rows}</div>`;
}
