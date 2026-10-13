"use client";

import { useMemo, useState } from "react";
import { typeName, renderLiveChart, renderResponseRows, displayName } from "@/lib/live/render";
import { deleteSessionResults } from "@/lib/actions/live-sessions";
import type { Slide } from "@/lib/live/types";
import type { LiveResponse } from "@/lib/live/render";

export type ResultSession = {
  id: string;
  title: string;
  code: string;
  status: "draft" | "active" | "ended";
  exchangeId: string | null;
  anonymous: boolean;
  createdAt: string;
  updatedAt: string;
  slides: Slide[];
  responsesBySlide: Record<number, LiveResponse[]>;
  participantCount: number;
  responseCount: number;
  leaderboard: [string, number][];
};

type SortKey = "date" | "name" | "participants" | "slides";

export function ResultsView({ sessions }: { sessions: ResultSession[] }) {
  const withData = useMemo(() => sessions.filter((s) => s.responseCount > 0), [sessions]);

  const [sortKey, setSortKey] = useState<SortKey>("date");
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set(withData.map((s) => s.id)));
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);

  const sorted = useMemo(() => {
    const copy = [...withData];
    switch (sortKey) {
      case "name":
        copy.sort((a, b) => a.title.localeCompare(b.title));
        break;
      case "participants":
        copy.sort((a, b) => b.participantCount - a.participantCount);
        break;
      case "slides":
        copy.sort((a, b) => b.slides.length - a.slides.length);
        break;
      default:
        copy.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    }
    return copy;
  }, [withData, sortKey]);

  function toggleExpand(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  function toggleSelectAll() {
    setSelected((prev) => (prev.size === sorted.length ? new Set() : new Set(sorted.map((s) => s.id))));
  }
  async function handleDelete(id: string) {
    if (!confirm("Delete results for this session? This cannot be undone.")) return;
    setPendingDelete(id);
    await deleteSessionResults(id);
    setSelected((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    setPendingDelete(null);
  }

  function exportHref(format: "csv" | "json") {
    const ids = selected.size > 0 ? [...selected] : sorted.map((s) => s.id);
    return `/live/results/export?format=${format}&ids=${ids.join(",")}`;
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-lg font-bold">Results &amp; Export</h1>

        {withData.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              className="el-input"
              style={{ width: "auto" }}
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value as SortKey)}
            >
              <option value="date">Newest first</option>
              <option value="name">Name (A–Z)</option>
              <option value="participants">Most participants</option>
              <option value="slides">Most slides</option>
            </select>
            {selectMode && (
              <button type="button" className="el-btn-outline" onClick={toggleSelectAll}>
                {selected.size === sorted.length ? "Deselect all" : "Select all"}
              </button>
            )}
            <a href={exportHref("csv")} className="el-btn-outline">
              Export CSV
            </a>
            <a href={exportHref("json")} className="el-btn-outline">
              Export JSON
            </a>
            <button
              type="button"
              className="el-btn-outline"
              onClick={() => {
                setSelectMode((m) => !m);
                setSelected(new Set());
              }}
            >
              {selectMode ? "Done" : "Select"}
            </button>
          </div>
        )}
      </div>

      {!withData.length ? (
        <div className="el-card flex flex-col items-center gap-2 p-12 text-center">
          <div className="text-3xl">📭</div>
          <p className="font-semibold">No results yet</p>
          <p className="el-muted text-sm">Results appear here once participants start answering a live session.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {sorted.map((s) => (
            <ResultSessionCard
              key={s.id}
              session={s}
              expanded={expanded.has(s.id)}
              onToggleExpand={() => toggleExpand(s.id)}
              selectMode={selectMode}
              selected={selected.has(s.id)}
              onToggleSelect={() => toggleSelect(s.id)}
              onDelete={() => handleDelete(s.id)}
              deleting={pendingDelete === s.id}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function ResultSessionCard({
  session,
  expanded,
  onToggleExpand,
  selectMode,
  selected,
  onToggleSelect,
  onDelete,
  deleting,
}: {
  session: ResultSession;
  expanded: boolean;
  onToggleExpand: () => void;
  selectMode: boolean;
  selected: boolean;
  onToggleSelect: () => void;
  onDelete: () => void;
  deleting: boolean;
}) {
  const date = new Date(session.updatedAt).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
  const slideCount = session.slides.filter((_, i) => (session.responsesBySlide[i]?.length ?? 0) > 0).length;
  const metaLine = [
    date,
    `${slideCount} slide${slideCount !== 1 ? "s" : ""}`,
    session.participantCount ? `${session.participantCount} participant${session.participantCount !== 1 ? "s" : ""}` : "",
    `code ${session.code}`,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="el-card overflow-hidden">
      <div
        className="flex cursor-pointer items-center gap-3 p-4 transition hover:bg-[var(--card2)]"
        onClick={onToggleExpand}
      >
        {selectMode && (
          <input
            type="checkbox"
            checked={selected}
            onClick={(e) => e.stopPropagation()}
            onChange={onToggleSelect}
            style={{ accentColor: "var(--accent)", width: 16, height: 16, flexShrink: 0, cursor: "pointer" }}
          />
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{session.title}</p>
          <p className="el-muted truncate text-xs">{metaLine}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2" onClick={(e) => e.stopPropagation()}>
          <a href={`/live/${session.id}/export?format=csv`} className="el-btn-outline" style={{ padding: ".4rem .85rem", fontSize: ".8rem" }}>
            CSV
          </a>
          <a href={`/live/${session.id}/export?format=json`} className="el-btn-outline" style={{ padding: ".4rem .85rem", fontSize: ".8rem" }}>
            JSON
          </a>
          <button
            type="button"
            onClick={onDelete}
            disabled={deleting}
            className="el-btn-outline"
            style={{ padding: ".4rem .7rem", fontSize: ".8rem", color: "var(--accent5)" }}
          >
            Delete
          </button>
        </div>
        <span
          className="shrink-0 text-xs el-muted transition-transform"
          style={{ transform: expanded ? "rotate(180deg)" : "none" }}
        >
          ▼
        </span>
      </div>

      {expanded && (
        <div className="flex flex-col gap-3 border-t p-4" style={{ borderColor: "var(--border)" }}>
          {session.slides.map((slide, idx) => {
            const answers = session.responsesBySlide[idx] ?? [];
            if (!answers.length) return null;
            const names = [...new Set(answers.map((a) => displayName(a.participant_name, session.anonymous)))];
            const nameList = names.slice(0, 8).join(", ") + (names.length > 8 ? ` +${names.length - 8} more` : "");
            return (
              <div className="rounded-[var(--radius2)] border p-4" style={{ borderColor: "var(--border)" }} key={slide.id}>
                <p className="text-xs font-bold uppercase tracking-wide" style={{ color: "var(--accent2)" }}>
                  Slide {idx + 1} · {typeName(slide.type)}
                </p>
                {slide.question && <p className="mt-1 font-semibold leading-snug">{slide.question}</p>}
                <p className="el-muted mt-1.5 text-xs">
                  {answers.length} response{answers.length !== 1 ? "s" : ""} · {nameList}
                </p>
                <div className="mt-3" dangerouslySetInnerHTML={{ __html: renderResponseRows(slide, answers, session.anonymous) }} />
                {slide.type !== "open_ended" && (
                  <div
                    className="mt-3 border-t pt-3"
                    style={{ borderColor: "var(--border)" }}
                    dangerouslySetInnerHTML={{
                      __html: renderLiveChart(slide, answers, new Set(), session.anonymous),
                    }}
                  />
                )}
              </div>
            );
          })}
          {session.leaderboard.length > 0 && (
            <div className="rounded-[var(--radius2)] border p-4" style={{ borderColor: "var(--border)", background: "var(--bg3)" }}>
              <p className="mb-2 text-xs font-bold uppercase tracking-wide el-muted">🏆 Top scores</p>
              <div className="flex flex-col gap-1">
                {session.leaderboard.slice(0, 5).map(([name, pts], i) => (
                  <div key={name} className="flex justify-between text-sm">
                    <span>
                      {["🥇", "🥈", "🥉"][i] || "·"} {displayName(name, session.anonymous)}
                    </span>
                    <span className="font-semibold" style={{ color: "var(--accent2)" }}>
                      {pts} pts
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
