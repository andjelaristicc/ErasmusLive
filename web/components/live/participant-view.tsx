"use client";

import { useEffect, useState, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { getDeviceToken } from "@/lib/live/device-token";
import { getSessionByCode, submitResponse } from "@/lib/actions/live-sessions";
import { typeName, getColors } from "@/lib/live/render";
import { presenceChannelName } from "@/lib/live/presence";
import type { Slide } from "@/lib/live/types";

type SessionState = {
  id: string;
  title: string;
  slides: Slide[];
  current_slide_index: number;
  accepting_answers: boolean;
  status: string;
  slide_started_at: string;
};

const LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H"];

export function ParticipantView({ initialCode }: { initialCode?: string }) {
  const [code, setCode] = useState(initialCode ?? "");
  const [name, setName] = useState("");
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);
  const [session, setSession] = useState<SessionState | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const submittingRef = useRef(false);
  const [scorePopup, setScorePopup] = useState<{ points: number; total?: number } | null>(null);
  // Multi-word word cloud only: words they've added so far this slide, and a
  // brief "Added!" flash after each one — this slide type stays interactive
  // instead of locking into the "submitted" screen, since you're meant to be
  // able to add another word later if you think of one.
  const [addedWords, setAddedWords] = useState<string[]>([]);
  const [wordAdded, setWordAdded] = useState(false);

  useEffect(() => {
    // localStorage (not sessionStorage) deliberately — a participant who
    // switches apps on their phone and comes back later, even in a fresh
    // tab, should still be recognized and dropped straight back into the
    // session instead of having to re-type their name.
    const savedName = localStorage.getItem("erasmuslive_p_name");
    // A QR-scanned code in the URL always wins over a stale saved code.
    const savedCode = localStorage.getItem("erasmuslive_p_code");
    const codeToUse = initialCode || savedCode;
    if (savedName) setName(savedName);
    if (codeToUse) setCode(codeToUse);

    if (codeToUse && savedName) {
      getSessionByCode(codeToUse).then((found) => {
        if (found) setSession(found as unknown as SessionState);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!session) return;
    const supabase = createClient();
    const channel = supabase
      .channel(presenceChannelName(session.id))
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "live_sessions", filter: `id=eq.${session.id}` },
        (payload) => {
          const row = payload.new as SessionState;
          setSession((prev) => (prev ? { ...prev, ...row } : prev));
        },
      )
      .subscribe((status) => {
        // Presence (who's currently connected, shown live on the presenter's
        // "online now" count) is separate from live_responses (who has ever
        // answered something) — tracking here is what lets the presenter see
        // someone the instant they join, before they've answered anything.
        if (status === "SUBSCRIBED") {
          channel.track({ token: getDeviceToken(), name: name || "Anonymous" });
        }
      });

    // Belt-and-suspenders, same reasoning as presenter-view.tsx: a phone on
    // flaky venue wifi/mobile data can have its realtime socket silently
    // drop without reconnecting cleanly. Without this, that person is stuck
    // staring at a stale slide indefinitely with no way to notice or
    // recover — at 40 people, some fraction of connections WILL blip during
    // any real session, so this can't depend on realtime alone.
    const pollId = setInterval(async () => {
      const fresh = await getSessionByCode(code);
      if (fresh) setSession((prev) => (prev ? { ...prev, ...(fresh as unknown as SessionState) } : prev));
    }, 5000);

    return () => {
      supabase.removeChannel(channel);
      clearInterval(pollId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.id]);

  useEffect(() => {
    setSubmitted(false);
    setSubmitError(null);
    submittingRef.current = false;
    setAddedWords([]);
    setWordAdded(false);
  }, [session?.current_slide_index]);

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    setJoining(true);
    setJoinError(null);
    const found = await getSessionByCode(code.trim());
    setJoining(false);
    if (!found) {
      setJoinError("Session not found. Check the code and try again.");
      return;
    }
    localStorage.setItem("erasmuslive_p_name", name);
    localStorage.setItem("erasmuslive_p_code", code.trim().toUpperCase());
    setSession(found as unknown as SessionState);
  }

  async function submit(value: string) {
    if (!value || String(value).trim() === "") return;
    // Guards against a double-tap or a double-firing touch event sending two
    // requests before the first one's response comes back — a ref (not
    // state) because it must block synchronously, before React has had a
    // chance to re-render and disable anything.
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitError(null);

    const currentSlide = session!.slides[session!.current_slide_index];
    const isMultiWordCloud = currentSlide?.type === "word_cloud" && !!currentSlide.multi;

    const result = await submitResponse({
      sessionId: session!.id,
      slideIndex: session!.current_slide_index,
      participantName: name || "Anonymous",
      participantToken: getDeviceToken(),
      value: String(value).trim(),
    });

    if (result.error) {
      submittingRef.current = false;
      setSubmitError(result.error);
      return;
    }
    if (result.points) {
      setScorePopup({ points: result.points, total: result.total });
      setTimeout(() => setScorePopup(null), 2500);
    }

    if (isMultiWordCloud) {
      // Stays interactive — this is the one slide type where submitting
      // doesn't lock you out, so you can add another word later.
      submittingRef.current = false;
      setAddedWords((prev) => [...prev, String(value).trim()]);
      setWordAdded(true);
      setTimeout(() => setWordAdded(false), 1200);
    } else {
      setSubmitted(true);
    }
  }

  if (!session) {
    return (
      <form onSubmit={handleJoin} className="join-form">
        <h2>Join a session</h2>
        <p>Enter the code your presenter shared.</p>
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="Enter code"
          required
          className="input-field"
          style={{ textAlign: "center", fontSize: "1.1rem", letterSpacing: "3px", fontWeight: 700 }}
        />
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your name"
          required
          className="input-field"
        />
        {joinError && <p className="el-error">{joinError}</p>}
        <button type="submit" disabled={joining} className="btn">
          {joining ? "Joining..." : "Join"}
        </button>
      </form>
    );
  }

  if (session.status === "ended") {
    return (
      <div className="question-card">
        <div className="submitted-state">
          <div className="check">🏁</div>
          <div style={{ fontSize: "1.1rem", fontWeight: 600 }}>Session ended</div>
          <div className="el-muted">Thanks for participating!</div>
        </div>
      </div>
    );
  }

  const slide = session.slides[session.current_slide_index];

  if (!session.accepting_answers) {
    return (
      <div className="question-card">
        <div className="submitted-state">
          <div className="check">⏸</div>
          <div style={{ fontSize: "1.1rem", fontWeight: 600 }}>Answers paused</div>
          <div className="el-muted">Waiting for the next question...</div>
        </div>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="question-card" style={{ position: "relative" }}>
        <div className="submitted-state">
          <div className="check">✅</div>
          <div style={{ fontSize: "1.1rem", fontWeight: 600, color: "var(--accent3)" }}>Response saved!</div>
          <div className="el-muted">Waiting for next question...</div>
        </div>
        {scorePopup && (
          <div className="score-popup">
            <div className="points">+{scorePopup.points}</div>
            <div style={{ fontSize: ".9rem", color: "var(--text2)" }}>points!</div>
            {!!scorePopup.total && (
              <div style={{ fontSize: ".8rem", color: "var(--text3)", marginTop: ".25rem" }}>
                Total: {scorePopup.total}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  if (!slide) return <p className="el-muted" style={{ textAlign: "center" }}>Waiting for the presenter...</p>;

  const isMultiWordCloud = slide.type === "word_cloud" && !!slide.multi;

  return (
    <div className="question-card">
      <div className="qtype">{typeName(slide.type)}</div>
      <h2>{slide.question}</h2>
      {isMultiWordCloud && (
        <p style={{ fontSize: ".82rem", color: "var(--text2)", textAlign: "center", marginBottom: ".75rem" }}>
          Add as many words as you like — submit one, then add another any time.
        </p>
      )}
      {submitError && (
        <p className="el-error" style={{ textAlign: "center", marginBottom: ".75rem" }}>
          {submitError} — tap your answer again to retry.
        </p>
      )}
      <SlideAnswer
        key={`${session.current_slide_index}-${addedWords.length}`}
        slide={slide}
        session={session}
        onSubmit={submit}
      />
      {isMultiWordCloud && (
        <div style={{ marginTop: ".9rem", textAlign: "center" }}>
          {wordAdded && (
            <p style={{ color: "var(--accent3)", fontSize: ".85rem", fontWeight: 600, marginBottom: ".4rem" }}>
              ✅ Added!
            </p>
          )}
          {addedWords.length > 0 && (
            <p style={{ fontSize: ".82rem", color: "var(--text3)" }}>
              You&apos;ve added: {addedWords.join(", ")}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function SlideAnswer({
  slide,
  session,
  onSubmit,
}: {
  slide: Slide;
  session: SessionState;
  onSubmit: (value: string) => void;
}) {
  const colors = getColors();

  if (slide.type === "multiple_choice" || slide.type === "quiz") {
    return (
      <div className="answer-grid">
        {slide.options.map((o, i) => (
          <button key={i} className="answer-btn" style={{ background: colors[i % colors.length] }} onClick={() => onSubmit(o)}>
            <span className="answer-letter">{LETTERS[i] || String.fromCharCode(65 + i)}</span>
            <span className="answer-text">{o}</span>
          </button>
        ))}
      </div>
    );
  }

  if (slide.type === "speed_quiz") {
    return <SpeedQuizAnswer slide={slide} session={session} onSubmit={onSubmit} />;
  }

  if (slide.type === "true_false") {
    return (
      <div className="tf-grid">
        <button className="tf-btn tf-true" onClick={() => onSubmit("true")}>
          ✅ True
        </button>
        <button className="tf-btn tf-false" onClick={() => onSubmit("false")}>
          ❌ False
        </button>
      </div>
    );
  }

  if (slide.type === "word_cloud") {
    return slide.multi ? (
      <TextAnswer onSubmit={onSubmit} placeholder="Your words, separated by commas..." maxLength={120} />
    ) : (
      <TextAnswer onSubmit={onSubmit} placeholder="Your keyword..." maxLength={30} />
    );
  }

  if (slide.type === "rating") {
    return <RatingAnswer max={slide.max || 5} onSubmit={onSubmit} />;
  }

  if (slide.type === "scale") {
    return (
      <div className="scale-row">
        {Array.from({ length: slide.max - slide.min + 1 }, (_, i) => slide.min + i).map((v) => (
          <button key={v} className="scale-btn" onClick={() => onSubmit(String(v))}>
            {v}
          </button>
        ))}
      </div>
    );
  }

  if (slide.type === "open_ended") {
    return <TextAnswer onSubmit={onSubmit} placeholder="Your answer..." textarea />;
  }

  if (slide.type === "emoji_reaction") {
    return (
      <div className="emoji-grid">
        {slide.emojis.map((e, i) => (
          <button key={i} className="emoji-reaction-btn" onClick={() => onSubmit(e)}>
            <span>{e}</span>
          </button>
        ))}
      </div>
    );
  }

  if (slide.type === "ranking") {
    return <RankingAnswer items={slide.items} onSubmit={onSubmit} />;
  }

  if (slide.type === "spinner") {
    return (
      <div className="submitted-state">
        <div className="check">🎯</div>
        <div className="el-muted">The presenter controls this activity</div>
      </div>
    );
  }

  if (slide.type === "team_pick") {
    return (
      <div className="team-grid">
        {slide.teams.map((team, i) => (
          <button
            key={team}
            className="team-btn"
            style={{ background: colors[i % colors.length] }}
            onClick={() => onSubmit(team)}
          >
            <span className="team-btn-name">{team}</span>
          </button>
        ))}
      </div>
    );
  }

  return null;
}

function TextAnswer({
  onSubmit,
  placeholder,
  maxLength,
  textarea,
}: {
  onSubmit: (v: string) => void;
  placeholder: string;
  maxLength?: number;
  textarea?: boolean;
}) {
  const [value, setValue] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (value.trim()) onSubmit(value.trim());
      }}
    >
      {textarea ? (
        <textarea
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={placeholder}
          rows={3}
          className="text-response"
          autoFocus
        />
      ) : (
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={placeholder}
          maxLength={maxLength}
          className="input-field"
          autoFocus
        />
      )}
      <button type="submit" className="btn" style={{ marginTop: ".75rem", width: "100%", justifyContent: "center" }}>
        Submit
      </button>
    </form>
  );
}

function RatingAnswer({ max, onSubmit }: { max: number; onSubmit: (v: string) => void }) {
  const [hover, setHover] = useState(0);
  return (
    <>
      <div className="rating-stars">
        {Array.from({ length: max }, (_, i) => i + 1).map((n) => (
          <button
            key={n}
            className="star-btn"
            onClick={() => onSubmit(String(n))}
            onMouseOver={() => setHover(n)}
            onMouseOut={() => setHover(0)}
          >
            {n <= hover ? "⭐" : "☆"}
          </button>
        ))}
      </div>
      <div style={{ textAlign: "center", fontSize: ".85rem", color: "var(--text2)" }}>Tap a star to rate</div>
    </>
  );
}

function RankingAnswer({ items, onSubmit }: { items: string[]; onSubmit: (v: string) => void }) {
  const [order, setOrder] = useState(() => [...items].sort(() => Math.random() - 0.5));
  const dragIndex = useRef<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  function handleDrop(index: number) {
    if (dragIndex.current === null || dragIndex.current === index) {
      setDragOverIndex(null);
      return;
    }
    setOrder((prev) => {
      const next = [...prev];
      const [moved] = next.splice(dragIndex.current!, 1);
      next.splice(index, 0, moved);
      return next;
    });
    dragIndex.current = null;
    setDragOverIndex(null);
  }

  return (
    <>
      <div className="rank-list">
        {order.map((item, i) => (
          <div
            key={item}
            className={`rank-item ${dragOverIndex === i ? "drag-over" : ""}`}
            draggable
            onDragStart={() => (dragIndex.current = i)}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOverIndex(i);
            }}
            onDragLeave={() => setDragOverIndex(null)}
            onDrop={() => handleDrop(i)}
          >
            <span className="rank-handle">☰</span>
            <span className="rank-num">{i + 1}</span>
            <span>{item}</span>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={() => onSubmit(JSON.stringify(order))}
        className="btn"
        style={{ marginTop: ".75rem", width: "100%", justifyContent: "center" }}
      >
        Submit Order
      </button>
    </>
  );
}

function SpeedQuizAnswer({
  slide,
  session,
  onSubmit,
}: {
  slide: Slide & { type: "speed_quiz" };
  session: SessionState;
  onSubmit: (v: string) => void;
}) {
  const total = slide.timer || 20;
  const [timeLeft, setTimeLeft] = useState(() => {
    const elapsed = Math.floor((Date.now() - new Date(session.slide_started_at).getTime()) / 1000);
    return Math.max(0, total - elapsed);
  });

  useEffect(() => {
    const startedAt = new Date(session.slide_started_at).getTime();
    const interval = setInterval(() => {
      const elapsed = Math.floor((Date.now() - startedAt) / 1000);
      setTimeLeft(Math.max(0, total - elapsed));
    }, 500);
    return () => clearInterval(interval);
  }, [session.slide_started_at, total]);

  const pct = Math.round((timeLeft / total) * 100);
  const colors = getColors();

  return (
    <>
      <div className="timer-bar">
        <div
          className="timer-bar-fill"
          style={{ width: `${pct}%`, background: pct <= 30 ? "var(--accent5)" : pct <= 50 ? "var(--accent4)" : undefined }}
        />
      </div>
      <div className={`speed-timer ${pct <= 30 ? "danger" : pct <= 50 ? "warning" : ""}`}>{timeLeft}</div>
      <div className="answer-grid">
        {slide.options.map((o, i) => (
          <button key={i} className="answer-btn" style={{ background: colors[i % colors.length] }} onClick={() => onSubmit(o)}>
            <span className="answer-letter">{LETTERS[i] || String.fromCharCode(65 + i)}</span>
            <span className="answer-text">{o}</span>
          </button>
        ))}
      </div>
    </>
  );
}
