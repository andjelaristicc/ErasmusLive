"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import {
  setCurrentSlide,
  setAcceptingAnswers,
  endSession,
  resetSlideResponses,
} from "@/lib/actions/live-sessions";
import { renderLiveChart, typeName, displayName, type LiveResponse } from "@/lib/live/render";
import { SpinnerWheel } from "@/components/live/spinner-wheel";
import { QrModal } from "@/components/live/qr-modal";
import { presenceChannelName } from "@/lib/live/presence";
import type { Slide } from "@/lib/live/types";

type PresenterResponse = LiveResponse & { id: string; slide_index: number };

export function PresenterView({
  sessionId,
  code,
  title,
  slides,
  initialSlideIndex,
  initialAccepting,
  initialStatus,
  anonymous,
  backHref,
}: {
  sessionId: string;
  code: string;
  title: string;
  slides: Slide[];
  initialSlideIndex: number;
  initialAccepting: boolean;
  initialStatus: string;
  anonymous: boolean;
  backHref: string;
}) {
  const [slideIndex, setSlideIndex] = useState(initialSlideIndex);
  const [accepting, setAccepting] = useState(initialAccepting);
  const [status, setStatus] = useState(initialStatus);
  const [responses, setResponses] = useState<PresenterResponse[]>([]);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showQR, setShowQR] = useState(false);
  const [showAllResults, setShowAllResults] = useState(false);
  const knownWordsRef = useRef<Map<number, Set<string>>>(new Map());
  const [onlineCount, setOnlineCount] = useState(0);

  const [reloading, setReloading] = useState(false);

  const reloadResponses = useCallback(async () => {
    const supabase = createClient();
    setReloading(true);
    const { data } = await supabase
      .from("live_responses")
      .select("id, participant_name, slide_index, value, points")
      .eq("session_id", sessionId);
    setReloading(false);
    if (data) setResponses(data as unknown as PresenterResponse[]);
  }, [sessionId]);

  useEffect(() => {
    const supabase = createClient();
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;

    reloadResponses();

    // Realtime gives instant updates, but postgres_changes can briefly miss
    // inserts that land before the channel finishes subscribing (see below) —
    // a periodic full re-fetch is the same belt-and-suspenders safety net the
    // legacy Firebase version had (its "every 3rd tick" full read), just
    // simpler here since a Postgres SELECT is always a consistent snapshot
    // (no eventual-consistency merge logic needed, just replace wholesale).
    const pollId = setInterval(reloadResponses, 4000);

    // See memory note / participant-view.tsx: must wait for the browser
    // client's session to hydrate from cookies before subscribing, or the
    // Realtime socket can authorize as anon (which can't read live_responses).
    supabase.auth.getSession().then(() => {
      if (cancelled) return;
      // Same channel name as participant-view.tsx tracks itself on — joining
      // that exact topic is what lets Presence see them (a differently-named
      // channel would never sync with theirs, even for the same session).
      channel = supabase
        .channel(presenceChannelName(sessionId))
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "live_responses", filter: `session_id=eq.${sessionId}` },
          (payload) => {
            const row = payload.new as unknown as PresenterResponse;
            setResponses((prev) => (prev.some((r) => r.id === row.id) ? prev : [...prev, row]));
          },
        )
        .on(
          "postgres_changes",
          { event: "UPDATE", schema: "public", table: "live_sessions", filter: `id=eq.${sessionId}` },
          (payload) => {
            const row = payload.new as { current_slide_index: number; accepting_answers: boolean; status: string };
            setSlideIndex(row.current_slide_index);
            setAccepting(row.accepting_answers);
            setStatus(row.status);
          },
        )
        .on("presence", { event: "sync" }, () => {
          setOnlineCount(Object.keys(channel!.presenceState()).length);
        })
        .subscribe();
    });

    return () => {
      cancelled = true;
      clearInterval(pollId);
      if (channel) supabase.removeChannel(channel);
    };
  }, [sessionId, reloadResponses]);

  const goTo = useCallback(
    (index: number) => {
      if (index < 0 || index >= slides.length) return;
      setSlideIndex(index);
      setCurrentSlide(sessionId, index);
    },
    [sessionId, slides.length],
  );

  const slide = slides[slideIndex];
  const slideResponses = responses.filter((r) => r.slide_index === slideIndex);

  if (!knownWordsRef.current.has(slideIndex)) knownWordsRef.current.set(slideIndex, new Set());
  const chartHtml = slide
    ? renderLiveChart(slide, slideResponses, knownWordsRef.current.get(slideIndex)!, anonymous)
    : "";

  // Same double-requestAnimationFrame trick as legacy: snap bars to 0 width,
  // then transition to their real width on the next paint, so the CSS
  // transition actually has something to animate from.
  const resultsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const bars = resultsRef.current?.querySelectorAll<HTMLElement>(".bar-fill");
    if (!bars || !bars.length) return;
    const targets = Array.from(bars).map((el) => el.style.width);
    bars.forEach((el) => {
      el.style.transition = "none";
      el.style.width = "0";
    });
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        bars.forEach((el, i) => {
          el.style.transition = "";
          el.style.width = targets[i];
        });
      }),
    );
  }, [chartHtml]);

  const scores = new Map<string, number>();
  for (const r of responses) {
    if (r.points) scores.set(r.participant_name, (scores.get(r.participant_name) ?? 0) + r.points);
  }
  const leaderboard = [...scores.entries()].sort((a, b) => b[1] - a[1]);
  const participantCount = new Set(responses.map((r) => r.participant_name)).size;

  async function handleReset() {
    if (!slide) return;
    const count = slideResponses.length;
    if (
      !confirm(
        `Delete ${count} response${count !== 1 ? "s" : ""} for slide ${slideIndex + 1}? Participants will be able to answer again after the reset. This cannot be undone.`,
      )
    )
      return;
    await resetSlideResponses(sessionId, slideIndex);
    setResponses((prev) => prev.filter((r) => r.slide_index !== slideIndex));
  }

  return (
    <div className="el-live-presenter">
      <div className="presenter-header">
        <Link href={backHref} className="btn btn-outline btn-sm">
          ← Sessions
        </Link>
        <span className="el-logo" style={{ fontSize: "1.3rem" }}>
          {title}
        </span>
        <span className="session-code">{code}</span>
        <span className="participants-badge" title="Currently connected, live">
          🟢 {onlineCount} online now
        </span>
        <a href={`/live/${sessionId}/export?format=csv`} className="btn btn-outline btn-sm">
          Export CSV
        </a>
        <a href={`/live/${sessionId}/export?format=json`} className="btn btn-outline btn-sm">
          Export JSON
        </a>
        <button type="button" onClick={() => setShowQR(true)} className="btn btn-outline btn-sm">
          📱 QR Code
        </button>
        {leaderboard.length > 0 && (
          <button type="button" onClick={() => setShowLeaderboard(true)} className="btn btn-outline btn-sm">
            🏆 Leaderboard
          </button>
        )}
        <button type="button" onClick={() => setShowAllResults(true)} className="btn btn-outline btn-sm">
          📊 Results
        </button>
        <div style={{ marginLeft: "auto", display: "flex", gap: ".5rem" }}>
          <button
            type="button"
            onClick={() => setAcceptingAnswers(sessionId, !accepting).then(() => setAccepting(!accepting))}
            className="btn btn-outline btn-sm"
          >
            {accepting ? "⏸ Pause answers" : "▶ Resume answers"}
          </button>
          <button
            type="button"
            onClick={() => endSession(sessionId)}
            disabled={status === "ended"}
            className="btn btn-danger btn-sm"
          >
            ⏹ End
          </button>
        </div>
      </div>

      <div className="presenter-body">
        <div className="sidebar">
          <div className="sidebar-header">Slides ({slides.length})</div>
          <div className="slide-list">
            {slides.map((s, i) => (
              <div
                key={s.id}
                className={`slide-item ${i === slideIndex ? "active" : ""}`}
                onClick={() => goTo(i)}
              >
                <span className="slide-num">{i + 1}</span>
                <span className="slide-title">{s.question || "(untitled)"}</span>
                <span className="slide-type-badge" style={{ background: "var(--bg4)", color: "var(--text2)" }}>
                  {typeName(s.type)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="main-stage">
          <div className="stage-content">
            {status === "ended" && <p className="el-error">This session has ended.</p>}
            {slide && (
              <>
                <div className="question-display">
                  <div className="question-type-label">{typeName(slide.type)}</div>
                  <h2>{slide.question || "(no question set)"}</h2>
                </div>
                <div className="results-panel">
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: ".75rem" }}>
                    <h3 style={{ margin: 0 }}>Live results</h3>
                    <button
                      type="button"
                      onClick={reloadResponses}
                      disabled={reloading}
                      title="Force reload responses"
                      style={{
                        background: "none",
                        border: "1px solid var(--border)",
                        borderRadius: 6,
                        color: "var(--text2)",
                        cursor: "pointer",
                        fontSize: ".85rem",
                        padding: ".2rem .45rem",
                        lineHeight: 1,
                      }}
                    >
                      🔄
                    </button>
                  </div>
                  {slide.type === "spinner" ? (
                    <SpinnerWheel names={slide.names} />
                  ) : (
                    <div ref={resultsRef} dangerouslySetInnerHTML={{ __html: chartHtml }} />
                  )}
                </div>
              </>
            )}
          </div>
          <div className="stage-controls">
            <button type="button" onClick={() => goTo(slideIndex - 1)} disabled={slideIndex === 0} className="btn btn-outline">
              ← Previous
            </button>
            <span className="el-muted">
              Slide {slideIndex + 1} of {slides.length}
            </span>
            <button
              type="button"
              onClick={() => goTo(slideIndex + 1)}
              disabled={slideIndex >= slides.length - 1}
              className="btn btn-outline"
            >
              Next →
            </button>
            <div style={{ marginLeft: "auto" }}>
              <button type="button" onClick={handleReset} disabled={!slide} className="btn btn-danger btn-sm">
                🔄 Reset
              </button>
            </div>
          </div>
        </div>
      </div>

      {showQR && <QrModal code={code} onClose={() => setShowQR(false)} />}

      {showAllResults && (
        <div className="lb-overlay" onClick={(e) => e.target === e.currentTarget && setShowAllResults(false)}>
          <div
            style={{
              background: "var(--bg3)",
              border: "1px solid var(--border2)",
              borderRadius: "var(--radius2)",
              width: "100%",
              maxWidth: 720,
              maxHeight: "85vh",
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "1.1rem 1.5rem",
                borderBottom: "1px solid var(--border)",
                flexShrink: 0,
              }}
            >
              <h2 style={{ fontSize: "1.05rem", margin: 0 }}>📊 Session Results</h2>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setShowAllResults(false)}>
                ✕ Close
              </button>
            </div>
            <div style={{ overflowY: "auto", padding: "1.25rem", flex: 1 }}>
              <div style={{ fontSize: ".8rem", color: "var(--text2)", marginBottom: "1rem" }}>
                {participantCount} participant{participantCount !== 1 ? "s" : ""} · {slides.length} slides · Currently
                on slide {slideIndex + 1}
              </div>
              {slides.map((s, i) => {
                const answers = responses.filter((r) => r.slide_index === i);
                if (!knownWordsRef.current.has(i)) knownWordsRef.current.set(i, new Set());
                return (
                  <div key={s.id} className="result-card">
                    <div
                      style={{
                        fontSize: ".72rem",
                        fontWeight: 700,
                        letterSpacing: "1px",
                        textTransform: "uppercase",
                        color: "var(--accent2)",
                        marginBottom: ".25rem",
                      }}
                    >
                      {i === slideIndex ? "▶ " : ""}
                      Slide {i + 1} · {typeName(s.type)}
                    </div>
                    <div style={{ fontSize: ".9rem", fontWeight: 700, marginBottom: ".6rem", lineHeight: 1.35 }}>
                      {s.question}
                    </div>
                    {answers.length ? (
                      <div
                        dangerouslySetInnerHTML={{
                          __html: renderLiveChart(s, answers, knownWordsRef.current.get(i)!, anonymous),
                        }}
                      />
                    ) : (
                      <div style={{ color: "var(--text3)", fontSize: ".8rem", padding: ".3rem 0" }}>No responses yet</div>
                    )}
                  </div>
                );
              })}
              {leaderboard.length > 0 && (
                <div
                  style={{
                    marginTop: ".75rem",
                    padding: ".75rem",
                    background: "var(--bg3)",
                    borderRadius: "var(--radius)",
                    border: "1px solid var(--border)",
                  }}
                >
                  <div
                    style={{
                      fontSize: ".7rem",
                      fontWeight: 700,
                      color: "var(--text3)",
                      textTransform: "uppercase",
                      letterSpacing: ".5px",
                      marginBottom: ".5rem",
                    }}
                  >
                    🏆 Leaderboard
                  </div>
                  {leaderboard.slice(0, 5).map(([name, pts], i) => (
                    <div key={name} style={{ display: "flex", justifyContent: "space-between", fontSize: ".85rem", padding: ".2rem 0" }}>
                      <span>
                        {["🥇", "🥈", "🥉"][i] || "·"} {displayName(name, anonymous)}
                      </span>
                      <span style={{ color: "var(--accent2)", fontWeight: 700 }}>{pts} pts</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {showLeaderboard && (
        <div className="lb-overlay" onClick={(e) => e.target === e.currentTarget && setShowLeaderboard(false)}>
          <div className="lb-box">
            <h2>🏆 Leaderboard</h2>
            <div className="leaderboard">
              {leaderboard.map(([name, score], i) => (
                <div key={name} className={`lb-row ${i < 3 ? "top" : ""}`}>
                  <span className="lb-rank">{["🥇", "🥈", "🥉"][i] || i + 1}</span>
                  <span className="lb-name">{displayName(name, anonymous)}</span>
                  <span className="lb-score">{score} pts</span>
                </div>
              ))}
            </div>
            <div style={{ marginTop: "1.25rem", textAlign: "center" }}>
              <button type="button" onClick={() => setShowLeaderboard(false)} className="btn btn-outline btn-sm">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
