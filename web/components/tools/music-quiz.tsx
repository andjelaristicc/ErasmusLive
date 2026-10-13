"use client";

import { useState } from "react";
import Link from "next/link";
import { parseCsv } from "@/lib/tools/csv";
import { useAutosave } from "@/lib/tools/use-autosave";

type MqEntry = { song: string; movie: string; name: string; revealed: boolean };
type MqMode = "song" | "movie" | "both";

type MusicQuizData = {
  filename?: string;
  csvRows?: string[][];
  headers?: string[];
  songCol?: number;
  movieCol?: number;
  nameCol?: number;
  data?: MqEntry[];
  mode?: MqMode;
};

function toSpotifyEmbed(url: string): string | null {
  const m = url.match(/spotify\.com\/(track|album|playlist|episode)\/([^?&\s]+)/);
  return m ? `https://open.spotify.com/embed/${m[1]}/${m[2]}?utm_source=generator` : null;
}

function toYoutubeEmbed(url: string): string | null {
  const m = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&?\s]+)/);
  return m ? `https://www.youtube.com/embed/${m[1]}?rel=0` : null;
}

function MqMedia({ url, type }: { url: string; type: "song" | "movie" }) {
  if (!url)
    return (
      <div style={{ padding: "1.5rem", textAlign: "center", color: "var(--text3)", fontSize: ".8rem", border: "1px dashed var(--border)", borderRadius: 8 }}>
        No link provided
      </div>
    );
  const icon = type === "song" ? "🎵" : "🎬";
  const label = type === "song" ? "Open in Spotify" : "Open in YouTube";
  const link = (
    <a href={url} target="_blank" rel="noopener" style={{ display: "inline-flex", alignItems: "center", gap: ".3rem", fontSize: ".75rem", color: "var(--text3)", marginTop: ".4rem", textDecoration: "none" }}>
      {icon} {label} ↗
    </a>
  );
  if (type === "song") {
    const embed = toSpotifyEmbed(url);
    if (embed)
      return (
        <>
          <iframe className="mq-iframe" src={embed} height={152} allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy" />
          {link}
        </>
      );
  }
  if (type === "movie") {
    const embed = toYoutubeEmbed(url);
    if (embed)
      return (
        <>
          <iframe className="mq-iframe" src={embed} height={200} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen loading="lazy" />
          {link}
        </>
      );
  }
  return (
    <a href={url} target="_blank" rel="noopener" className="mq-fallback-btn">
      {icon} {label} ↗
    </a>
  );
}

export function MusicQuiz({
  instanceId,
  instanceTitle,
  initialData,
}: {
  instanceId: string;
  instanceTitle: string;
  initialData: MusicQuizData;
}) {
  const [filename, setFilename] = useState(initialData.filename ?? "");
  const [csvRows, setCsvRows] = useState<string[][]>(initialData.csvRows ?? []);
  const [headers, setHeaders] = useState<string[]>(initialData.headers ?? []);
  const [songCol, setSongCol] = useState(initialData.songCol ?? 1);
  const [movieCol, setMovieCol] = useState(initialData.movieCol ?? 2);
  const [nameCol, setNameCol] = useState(initialData.nameCol ?? 0);
  const [data, setData] = useState<MqEntry[]>(initialData.data ?? []);
  const [mode, setMode] = useState<MqMode>(initialData.mode ?? "both");
  const [presenting, setPresenting] = useState(false);
  const [current, setCurrent] = useState(0);
  // presenting/current are deliberately left out of the saved blob — always
  // reopening on the setup step (like every other tool here) is simpler and
  // less surprising than resuming mid-presentation from a stale position.
  const saveStatus = useAutosave(instanceId, {
    filename,
    csvRows,
    headers,
    songCol,
    movieCol,
    nameCol,
    data,
    mode,
  });

  function handleCsvFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFilename(file.name);
    const reader = new FileReader();
    reader.onload = (ev) => {
      const rows = parseCsv(String(ev.target?.result || ""));
      if (rows.length < 2) {
        alert("CSV appears empty.");
        return;
      }
      setCsvRows(rows);
      const hdrs = rows[0];
      setHeaders(hdrs);
      const lower = hdrs.map((h) => h.toLowerCase());
      const songIdx = lower.findIndex((h) => h.includes("song") || h.includes("spotify") || h.includes("music"));
      const movieIdx = lower.findIndex((h) => h.includes("movie") || h.includes("film") || h.includes("youtube") || h.includes("trailer"));
      const nameIdx = lower.findIndex((h) => h.includes("name") || h.includes("ime") || h.includes("naziv"));
      const si = songIdx !== -1 ? songIdx : 1;
      const mi = movieIdx !== -1 ? movieIdx : Math.min(2, hdrs.length - 1);
      const ni = nameIdx !== -1 ? nameIdx : hdrs.length - 1;
      setSongCol(si);
      setMovieCol(mi);
      setNameCol(ni);
      loadEntries(rows, si, mi, ni);
    };
    reader.readAsText(file, "UTF-8");
  }

  function loadEntries(rows: string[][], si: number, mi: number, ni: number) {
    const entries = rows
      .slice(1)
      .map((row) => ({
        song: (row[si] || "").trim(),
        movie: (row[mi] || "").trim(),
        name: (row[ni] || "").trim(),
        revealed: false,
      }))
      .filter((e) => e.song || e.movie);
    setData(entries);
  }

  function onColChange(si: number, mi: number, ni: number) {
    setSongCol(si);
    setMovieCol(mi);
    setNameCol(ni);
    loadEntries(csvRows, si, mi, ni);
  }

  function startQuiz() {
    setData((prev) => prev.map((e) => ({ ...e, revealed: false })));
    setCurrent(0);
    setPresenting(true);
  }

  function nav(dir: -1 | 1) {
    setCurrent((prev) => {
      const n = prev + dir;
      if (n < 0 || n >= data.length) return prev;
      return n;
    });
  }

  function revealCurrent() {
    setData((prev) => prev.map((e, i) => (i === current ? { ...e, revealed: !e.revealed } : e)));
  }

  function revealAll() {
    if (!confirm("Reveal all names now?")) return;
    setData((prev) => prev.map((e) => ({ ...e, revealed: true })));
  }

  if (presenting) {
    const total = data.length;
    const e = data[current];
    const showSong = mode === "song" || mode === "both";
    const showMovie = mode === "movie" || mode === "both";
    const rowStyle = mode === "both" ? undefined : { gridTemplateColumns: "1fr", maxWidth: 400, marginLeft: "auto", marginRight: "auto" as const };

    return (
      <div style={{ margin: "-1.5rem" }}>
        <div className="mq-pres-header">
          <button type="button" className="btn btn-outline btn-sm" onClick={() => setPresenting(false)}>
            ← Setup
          </button>
          <span className="mq-counter">{total ? `${current + 1} / ${total}` : "—"}</span>
          <span style={{ fontSize: ".7rem", color: "var(--text3)" }}>
            {saveStatus === "saving" ? "Saving…" : saveStatus === "saved" ? "✓ Saved" : ""}
          </span>
          <div className="ml-auto">
            <button type="button" className="btn btn-outline btn-sm" onClick={revealAll}>
              👁 Reveal All
            </button>
          </div>
        </div>
        <div className="mq-pres-body">
          <div className="mq-card">
            {!total ? (
              <p style={{ textAlign: "center", color: "var(--text3)", padding: "2rem" }}>No entries.</p>
            ) : (
              <>
                <div className="mq-entry-badge">
                  Entry {current + 1} of {total}
                </div>
                <div className="mq-media-row" style={rowStyle}>
                  {showSong && (
                    <div className="mq-media-block">
                      <label>🎵 Favorite Song</label>
                      <MqMedia url={e.song} type="song" />
                    </div>
                  )}
                  {showMovie && (
                    <div className="mq-media-block">
                      <label>🎬 Favorite Movie</label>
                      <MqMedia url={e.movie} type="movie" />
                    </div>
                  )}
                </div>
                <div className="mq-name-box">
                  {e.revealed ? (
                    <>
                      <div className="mq-name-clear">{e.name || "(no name)"}</div>
                      <button type="button" className="btn btn-outline btn-sm" style={{ marginTop: ".85rem" }} onClick={revealCurrent}>
                        🙈 Hide Name
                      </button>
                    </>
                  ) : (
                    <>
                      <div className="mq-name-blur" aria-hidden="true">
                        {e.name || "???"}
                      </div>
                      <button type="button" className="btn btn-sm" style={{ marginTop: ".85rem" }} onClick={revealCurrent}>
                        👁 Show Name
                      </button>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
          <div className="mq-nav-row">
            <button type="button" className="btn btn-outline" disabled={current === 0} onClick={() => nav(-1)}>
              ← Prev
            </button>
            <button type="button" className="btn" disabled={current >= total - 1} onClick={() => nav(1)}>
              Next →
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ margin: "-1.5rem" }}>
      <div className="bingo-header">
        <Link href="/tools/music-quiz" className="btn btn-outline btn-sm">
          ← Music &amp; Movie Quizzes
        </Link>
        <h2>{instanceTitle}</h2>
        <span style={{ fontSize: ".7rem", color: "var(--text3)" }}>
          {saveStatus === "saving" ? "Saving…" : saveStatus === "saved" ? "✓ Saved" : ""}
        </span>
      </div>
      <div className="mq-setup-body">
        <div className="mq-setup-inner">
          <div className="bingo-step">
            <h3>1 · Upload Google Forms responses</h3>
            <p style={{ fontSize: ".82rem", color: "var(--text2)", marginBottom: ".9rem" }}>
              In Google Sheets: <strong>File → Download → CSV</strong>
            </p>
            <label className="btn btn-outline" style={{ cursor: "pointer", display: "inline-flex", gap: ".4rem" }}>
              📂 Choose CSV file
              <input type="file" accept=".csv,.txt" style={{ display: "none" }} onChange={handleCsvFile} />
            </label>
            <span style={{ marginLeft: ".75rem", fontSize: ".82rem", color: "var(--text2)" }}>{filename}</span>
          </div>

          {headers.length > 0 && (
            <div className="bingo-step">
              <h3>2 · Map columns</h3>
              <p style={{ fontSize: ".82rem", color: "var(--text2)", marginBottom: ".85rem" }}>We auto-detected these — adjust if needed.</p>
              <div style={{ display: "flex", flexDirection: "column", gap: ".65rem" }}>
                <div>
                  <label style={{ fontSize: ".75rem", fontWeight: 700, color: "var(--text3)", textTransform: "uppercase", letterSpacing: ".6px", display: "block", marginBottom: ".3rem" }}>
                    🎵 Favorite Song (Spotify link)
                  </label>
                  <select className="input-field" style={{ margin: 0 }} value={songCol} onChange={(e) => onColChange(parseInt(e.target.value), movieCol, nameCol)}>
                    {headers.map((h, i) => (
                      <option key={i} value={i}>
                        {h || "Column " + (i + 1)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: ".75rem", fontWeight: 700, color: "var(--text3)", textTransform: "uppercase", letterSpacing: ".6px", display: "block", marginBottom: ".3rem" }}>
                    🎬 Favorite Movie (YouTube link)
                  </label>
                  <select className="input-field" style={{ margin: 0 }} value={movieCol} onChange={(e) => onColChange(songCol, parseInt(e.target.value), nameCol)}>
                    {headers.map((h, i) => (
                      <option key={i} value={i}>
                        {h || "Column " + (i + 1)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: ".75rem", fontWeight: 700, color: "var(--text3)", textTransform: "uppercase", letterSpacing: ".6px", display: "block", marginBottom: ".3rem" }}>
                    👤 Participant Name
                  </label>
                  <select className="input-field" style={{ margin: 0 }} value={nameCol} onChange={(e) => onColChange(songCol, movieCol, parseInt(e.target.value))}>
                    {headers.map((h, i) => (
                      <option key={i} value={i}>
                        {h || "Column " + (i + 1)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {data.length > 0 && (
            <div className="bingo-step">
              <h3>3 · Ready</h3>
              <p style={{ fontSize: ".88rem", color: "var(--text2)", marginBottom: ".85rem" }}>
                {data.length} entries loaded in original order. Names are hidden — click to show or hide each one.
              </p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: ".5rem", marginBottom: "1rem" }}>
                {(
                  [
                    ["song", "🎵 Music only"],
                    ["both", "🎵🎬 Both"],
                    ["movie", "🎬 Movie only"],
                  ] as [MqMode, string][]
                ).map(([value, label]) => (
                  <label
                    key={value}
                    style={{ display: "flex", alignItems: "center", gap: ".35rem", padding: ".4rem .85rem", borderRadius: 8, border: "1px solid var(--border)", cursor: "pointer", fontSize: ".85rem", userSelect: "none" }}
                  >
                    <input
                      type="radio"
                      name="mq-mode"
                      value={value}
                      checked={mode === value}
                      onChange={() => setMode(value)}
                      style={{ accentColor: "var(--accent)" }}
                    />{" "}
                    {label}
                  </label>
                ))}
              </div>
              <button type="button" className="btn" onClick={startQuiz}>
                ▶ Start Quiz →
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
