import Link from "next/link";
import { DeleteSessionButton } from "@/components/live/delete-session-button";
import { DuplicateSessionButton } from "@/components/live/duplicate-session-button";
import { getColors } from "@/lib/live/render";
import type { SessionWithStats } from "@/lib/live/session-stats";

// Same harmonized Transit palette used for bar charts/word clouds/team
// pick (lib/live/render.ts) — reused here for each session card's
// left-border accent so the cycling color scheme is consistent app-wide.
const COLORS = getColors();

export function SessionList({
  sessions,
  exchangeNameById,
}: {
  sessions: SessionWithStats[];
  /** Only passed on the global /live page — shows which exchange (if any) each session belongs to. */
  exchangeNameById?: Map<string, string>;
}) {
  if (!sessions.length) {
    return (
      <div style={{ textAlign: "center", padding: "4rem 2rem", color: "var(--text3)" }}>
        <div style={{ fontSize: "3.5rem", marginBottom: "1rem" }}>🗂️</div>
        <div style={{ fontSize: "1.1rem", fontWeight: 700, color: "var(--text)", marginBottom: ".4rem" }}>
          No sessions yet
        </div>
        <div style={{ fontSize: ".88rem" }}>Create your first session to get started</div>
      </div>
    );
  }

  return (
    <div>
      {sessions.map((s, i) => {
        const href = s.status === "active" ? `/live/${s.id}/present` : `/live/${s.id}/build`;
        const date = new Date(s.updated_at).toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
          year: "numeric",
        });
        const exchangeLabel = exchangeNameById
          ? s.exchange_id
            ? exchangeNameById.get(s.exchange_id) ?? "Unknown exchange"
            : "Standalone"
          : null;
        const metaLine = [
          `${s.slideCount} slide${s.slideCount !== 1 ? "s" : ""}`,
          `code ${s.code}`,
          s.status === "draft" ? "never presented" : s.status,
          s.participantCount ? `${s.participantCount} participant${s.participantCount !== 1 ? "s" : ""}` : "",
          `edited ${date}`,
        ]
          .filter(Boolean)
          .join(" · ");

        return (
          <div key={s.id} className="session-card" style={{ "--card-color": COLORS[i % COLORS.length] } as React.CSSProperties}>
            <Link href={href} className="session-card-info">
              <div style={{ display: "flex", alignItems: "center", gap: ".5rem" }}>
                <div className="session-card-title">{s.title}</div>
                {exchangeLabel && (
                  <span
                    style={{
                      fontSize: ".68rem",
                      fontWeight: 700,
                      padding: ".1rem .5rem",
                      borderRadius: 20,
                      background: s.exchange_id ? "var(--bg4)" : "rgba(0,0,0,.04)",
                      color: s.exchange_id ? "var(--accent2)" : "var(--text3)",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {exchangeLabel}
                  </span>
                )}
              </div>
              <div className="session-card-meta">{metaLine}</div>
            </Link>
            <div className="session-card-actions">
              <Link href={`/live/${s.id}/build`} className="btn btn-outline btn-sm">
                ✏️ Edit
              </Link>
              <Link
                href={`/live/${s.id}/present`}
                className="btn btn-sm"
                aria-disabled={!s.slideCount}
                title={!s.slideCount ? "Add slides first" : undefined}
              >
                ▶ {s.status === "active" ? "Present" : "Start"}
              </Link>
              <DuplicateSessionButton sessionId={s.id} exchangeId={s.exchange_id} />
              <DeleteSessionButton sessionId={s.id} exchangeId={s.exchange_id} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
