"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { parseCsv } from "@/lib/tools/csv";
import { useAutosave } from "@/lib/tools/use-autosave";

type BingoEntry = { fact: string; name: string };

type BingoData = {
  filename?: string;
  csvRows?: string[][];
  headers?: string[];
  factColIdx?: number;
  nameColIdx?: number;
  bingoData?: BingoEntry[];
  checked?: boolean[];
  splitMode?: boolean;
  splitSep?: string;
  title?: string;
};

function splitResponses(responses: string[], sep: string): { r1: string[]; r2: string[] } {
  const r1: string[] = [];
  const r2: string[] = [];
  for (const resp of responses) {
    const parts = resp
      .split(sep)
      .map((s) => s.trim())
      .filter((s) => s.length);
    if (parts.length >= 2) {
      r1.push(parts[0]);
      r2.push(parts.slice(1).join(" "));
    } else if (parts.length === 1) {
      r1.push(parts[0]);
    }
  }
  return { r1, r2 };
}

/**
 * The single source of truth for a card's layout (which fact sits in which
 * cell, and where the free spaces land). Computed once and reused for both
 * the on-screen preview and the print output, so what you see is exactly
 * what prints — previously each shuffled independently with its own
 * Math.random() call, so the print never matched the preview.
 */
function buildCardCells(facts: string[]): (string | null)[] {
  const cols = 5;
  const rows = Math.ceil(facts.length / cols);
  const total = rows * cols;
  const items: (string | null)[] = [...facts];
  const needed = total - items.length;
  for (let i = 0; i < needed; i++) items.push(null);
  return items.sort(() => Math.random() - 0.5);
}

function BingoGrid({ cells, title }: { cells: (string | null)[]; title: string }) {
  const cols = 5;
  return (
    <div className="bingo-preview" style={{ gridTemplateColumns: `repeat(${cols},1fr)` }}>
      {cells.map((t, i) =>
        t === null ? (
          <div className="bp-cell free" key={i}>
            {title}
          </div>
        ) : (
          <div className="bp-cell" key={i}>
            {t}
          </div>
        ),
      )}
    </div>
  );
}

function makePrintTable(cells: (string | null)[], title: string): string {
  const cols = 5;
  const numRows = Math.ceil(cells.length / cols);
  const cellH = Math.floor(255 / numRows);
  let rows = "";
  for (let r = 0; r < numRows; r++) {
    let tds = "";
    for (let c = 0; c < cols; c++) {
      const val = cells[r * cols + c];
      tds += val === null ? `<td class="free-cell"><div>${title}</div></td>` : `<td><div>${val}</div></td>`;
    }
    rows += `<tr>${tds}</tr>`;
  }
  return `<table style="--cell-h:${cellH}mm">${rows}</table>`;
}

export function Bingo({
  instanceId,
  instanceTitle,
  initialData,
}: {
  instanceId: string;
  instanceTitle: string;
  initialData: BingoData;
}) {
  const [filename, setFilename] = useState(initialData.filename ?? "");
  const [csvRows, setCsvRows] = useState<string[][]>(initialData.csvRows ?? []);
  const [headers, setHeaders] = useState<string[]>(initialData.headers ?? []);
  const [factColIdx, setFactColIdx] = useState(initialData.factColIdx ?? 0);
  const [nameColIdx, setNameColIdx] = useState(initialData.nameColIdx ?? -1);
  const [bingoData, setBingoData] = useState<BingoEntry[]>(initialData.bingoData ?? []);
  const [checked, setChecked] = useState<boolean[]>(initialData.checked ?? []);
  const [splitMode, setSplitMode] = useState(initialData.splitMode ?? false);
  const [splitSep, setSplitSep] = useState(initialData.splitSep ?? "\n");
  const [title, setTitle] = useState(initialData.title ?? "SOCIAL BINGO");
  const saveStatus = useAutosave(instanceId, {
    filename,
    csvRows,
    headers,
    factColIdx,
    nameColIdx,
    bingoData,
    checked,
    splitMode,
    splitSep,
    title,
  });

  function handleCsvFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFilename(file.name);
    const reader = new FileReader();
    reader.onload = (ev) => {
      const rows = parseCsv(String(ev.target?.result || ""));
      if (rows.length < 2) {
        alert("CSV appears empty or has only one row.");
        return;
      }
      setCsvRows(rows);
      const hdrs = rows[0];
      setHeaders(hdrs);
      const lower = hdrs.map((h) => h.toLowerCase());
      const nameIdx = lower.findIndex((h) => h.includes("name") || h.includes("ime") || h.includes("naziv"));
      const factIdx = hdrs.length - 1;
      setFactColIdx(factIdx);
      setNameColIdx(nameIdx);
      loadColumn(rows, factIdx, nameIdx);
    };
    reader.readAsText(file, "UTF-8");
  }

  function loadColumn(rows: string[][], colIdx: number, nameIdx: number) {
    const hasNames = nameIdx >= 0;
    const data = rows
      .slice(1)
      .map((row) => ({ fact: (row[colIdx] || "").trim(), name: hasNames ? (row[nameIdx] || "").trim() : "" }))
      .filter((d) => d.fact.length > 0);
    setBingoData(data);
    setChecked(data.map(() => true));
  }

  function onColumnChange(fact: number, name: number) {
    setFactColIdx(fact);
    setNameColIdx(name);
    loadColumn(csvRows, fact, name);
  }

  const checkedResponses = bingoData.filter((_, i) => checked[i]).map((d) => d.fact);
  const checkedCount = checkedResponses.length;
  const hasNames = bingoData.some((d) => d.name);

  const splitInfo = splitMode ? splitResponses(checkedResponses, splitSep) : null;

  const cardCells = useMemo(() => {
    if (splitMode) {
      const { r1, r2 } = splitResponses(checkedResponses, splitSep);
      return { r1: buildCardCells(r1), r2: buildCardCells(r2) };
    }
    return { single: buildCardCells(checkedResponses) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkedResponses.join("|"), splitMode, splitSep]);

  function toggleAll(i: number) {
    setChecked((prev) => prev.map((c, j) => (j === i ? !c : c)));
  }

  function generateCard() {
    if (!checkedResponses.length) {
      alert("No responses selected.");
      return;
    }
    const baseTitle = (title.trim() || "SOCIAL BINGO").toUpperCase();
    const pages: { table: string; title: string }[] = [];
    if (splitMode) {
      if (!cardCells.r1?.length && !cardCells.r2?.length) {
        alert("Could not split responses — try a different separator.");
        return;
      }
      pages.push({ table: makePrintTable(cardCells.r1!, baseTitle + " · ROUND 1"), title: baseTitle + " · ROUND 1" });
      pages.push({ table: makePrintTable(cardCells.r2!, baseTitle + " · ROUND 2"), title: baseTitle + " · ROUND 2" });
    } else {
      pages.push({ table: makePrintTable(cardCells.single!, baseTitle), title: baseTitle });
    }

    const pageHtml = pages.map(({ table, title: t }) => `<div class="card-page"><h1>${t}</h1>${table}</div>`).join("");
    const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>${baseTitle}</title><style>
    @page{size:A4 portrait;margin:0}
    *{box-sizing:border-box;margin:0;padding:0}
    body{font-family:'Segoe UI',Arial,sans-serif;background:#fff;color:#111;padding:12mm}
    .card-page{display:flex;flex-direction:column;align-items:center;page-break-after:always}
    .card-page:last-child{page-break-after:avoid}
    h1{font-size:1.4rem;font-weight:900;letter-spacing:.13em;text-transform:uppercase;margin-bottom:.2rem;text-align:center}
    table{width:100%;border-collapse:collapse;table-layout:fixed}
    td{width:20%;height:var(--cell-h,46mm);border:2px solid #111;padding:4px;text-align:center;vertical-align:middle;word-break:break-word}
    td div{font-size:.68rem;line-height:1.35;overflow:hidden}
    .free-cell{background:#1a1a2e}
    .free-cell div{color:#fff;font-weight:900;font-size:.75rem;letter-spacing:.06em;text-transform:uppercase}
    @media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
  </style></head><body>${pageHtml}</body></html>`;

    const win = window.open("", "_blank");
    if (!win) {
      alert("Pop-up blocked. Please allow pop-ups for this site and try again.");
      return;
    }
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 600);
  }

  return (
    <div style={{ margin: "-1.5rem" }}>
      <div className="bingo-header">
        <Link href="/tools/bingo" className="btn btn-outline btn-sm">
          ← Bingo sets
        </Link>
        <h2>{instanceTitle}</h2>
        <span style={{ fontSize: ".7rem", color: "var(--text3)" }}>
          {saveStatus === "saving" ? "Saving…" : saveStatus === "saved" ? "✓ Saved" : ""}
        </span>
      </div>
      <div className="bingo-body">
        <div className="bingo-inner">
          <p
            style={{
              fontSize: ".84rem",
              color: "var(--text2)",
              lineHeight: 1.5,
              marginBottom: "1.25rem",
              maxWidth: 820,
            }}
          >
            Social Bingo turns a spreadsheet of participant answers (e.g. responses to &ldquo;share a fun fact about
            yourself&rdquo;) into a printable bingo card — everyone mingles and tries to find who matches each square.
            Export your form&apos;s responses as a CSV and upload it below; you&apos;ll then pick which column holds the
            answers to put on the card.
          </p>
          <div className="tool-cols">
          <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
          <div className="bingo-step">
            <h3>1 · Upload Google Forms responses</h3>
            <p style={{ fontSize: ".82rem", color: "var(--text2)", marginBottom: ".9rem" }}>
              In Google Sheets: <strong>File → Download → Comma-separated values (.csv)</strong>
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
              <div style={{ display: "flex", flexDirection: "column", gap: ".65rem" }}>
                <div>
                  <label style={{ fontSize: ".75rem", fontWeight: 700, color: "var(--text3)", textTransform: "uppercase", letterSpacing: ".6px", display: "block", marginBottom: ".3rem" }}>
                    Facts column
                  </label>
                  <select
                    className="input-field"
                    style={{ margin: 0 }}
                    value={factColIdx}
                    onChange={(e) => onColumnChange(parseInt(e.target.value), nameColIdx)}
                  >
                    {headers.map((h, i) => (
                      <option key={i} value={i}>
                        {h || "Column " + (i + 1)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: ".75rem", fontWeight: 700, color: "var(--text3)", textTransform: "uppercase", letterSpacing: ".6px", display: "block", marginBottom: ".3rem" }}>
                    Name column <span style={{ fontWeight: 400, textTransform: "none", letterSpacing: 0 }}>(optional — for reference list)</span>
                  </label>
                  <select
                    className="input-field"
                    style={{ margin: 0 }}
                    value={nameColIdx}
                    onChange={(e) => onColumnChange(factColIdx, parseInt(e.target.value))}
                  >
                    <option value={-1}>(none)</option>
                    {headers.map((h, i) => (
                      <option key={i} value={i}>
                        {h || "Column " + (i + 1)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <p style={{ fontSize: ".78rem", color: "var(--text3)", marginTop: ".5rem" }}>
                {bingoData.length} non-empty responses found
              </p>
            </div>
          )}

          {bingoData.length > 0 && (
            <div className="bingo-step">
              <h3>3 · Review & configure</h3>
              <p style={{ fontSize: ".82rem", color: "var(--text2)", marginBottom: ".7rem" }}>
                Uncheck any to exclude. Need at least 24 for a full 5×5 card.
              </p>
              <div className="bingo-responses">
                {bingoData.map((d, i) => (
                  <label className="bingo-response-item" key={i}>
                    <input type="checkbox" checked={checked[i] ?? true} onChange={() => toggleAll(i)} />
                    <span style={{ flex: 1 }}>{d.fact}</span>
                    {hasNames && d.name && (
                      <span style={{ fontSize: ".72rem", color: "var(--text3)", flexShrink: 0, paddingLeft: ".5rem", whiteSpace: "nowrap" }}>
                        {d.name}
                      </span>
                    )}
                  </label>
                ))}
              </div>
              <p style={{ fontSize: ".78rem", marginTop: ".4rem" }}>
                <span style={{ color: checkedCount >= 24 ? "var(--accent3)" : "var(--accent5)" }}>{checkedCount} selected</span>
                {checkedCount >= 24 ? " ✓ enough for a full card" : ` — need ${24 - checkedCount} more for a full card`}
              </p>

              <div style={{ marginTop: ".9rem", padding: ".85rem", background: "rgba(255,255,255,.04)", borderRadius: 8, border: "1px solid var(--border)" }}>
                <label style={{ display: "flex", alignItems: "center", gap: ".5rem", cursor: "pointer", userSelect: "none" }}>
                  <input
                    type="checkbox"
                    style={{ accentColor: "var(--accent)", width: 15, height: 15 }}
                    checked={splitMode}
                    onChange={(e) => setSplitMode(e.target.checked)}
                  />
                  <span style={{ fontSize: ".84rem", fontWeight: 600 }}>Each response has 2 facts — split into Round 1 & Round 2</span>
                </label>
                {splitMode && (
                  <div style={{ marginTop: ".75rem" }}>
                    <p style={{ fontSize: ".8rem", color: "var(--text2)", marginBottom: ".5rem" }}>
                      How are the 2 facts separated in each response?
                    </p>
                    <div style={{ display: "flex", gap: ".45rem", flexWrap: "wrap" }}>
                      <button type="button" className={`btn btn-sm ${splitSep === "\n" ? "" : "btn-outline"}`} style={{ fontSize: ".75rem" }} onClick={() => setSplitSep("\n")}>
                        ↵ New line
                      </button>
                      <button type="button" className={`btn btn-sm ${splitSep === ". " ? "" : "btn-outline"}`} style={{ fontSize: ".75rem" }} onClick={() => setSplitSep(". ")}>
                        · Period
                      </button>
                      <button type="button" className={`btn btn-sm ${splitSep === " / " ? "" : "btn-outline"}`} style={{ fontSize: ".75rem" }} onClick={() => setSplitSep(" / ")}>
                        / Slash
                      </button>
                    </div>
                    {splitInfo && (
                      <p style={{ fontSize: ".75rem", color: "var(--text3)", marginTop: ".5rem" }}>
                        Round 1: <span style={{ color: splitInfo.r1.length >= 24 ? "var(--accent3)" : "var(--accent5)" }}>{splitInfo.r1.length} facts</span>
                        {" · "}
                        Round 2: <span style={{ color: splitInfo.r2.length >= 24 ? "var(--accent3)" : "var(--accent5)" }}>{splitInfo.r2.length} facts</span>
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div style={{ marginTop: "1rem", display: "flex", alignItems: "flex-end", gap: ".75rem", flexWrap: "wrap" }}>
                <div style={{ flex: 1, minWidth: 180 }}>
                  <label style={{ fontSize: ".75rem", fontWeight: 700, color: "var(--text3)", textTransform: "uppercase", letterSpacing: ".6px", display: "block", marginBottom: ".35rem" }}>
                    Card title (center cell)
                  </label>
                  <input className="input-field" style={{ margin: 0 }} value={title} onChange={(e) => setTitle(e.target.value)} />
                </div>
                <button type="button" className="btn" onClick={generateCard}>
                  {splitMode ? "🖨️ Generate Round 1 & Round 2" : "🖨️ Generate & Print"}
                </button>
              </div>
            </div>
          )}

          {hasNames && bingoData.length > 0 && (
            <div className="bingo-step">
              <h3>Reference list — facts by name</h3>
              <p style={{ fontSize: ".8rem", color: "var(--text2)", marginBottom: ".75rem" }}>
                Use this while reading out the bingo results to know whose fact is whose.
              </p>
              <div style={{ display: "flex", flexDirection: "column", gap: ".3rem" }}>
                {bingoData.map((d, i) => {
                  let factNode: React.ReactNode;
                  if (splitMode && splitSep) {
                    const parts = d.fact.split(splitSep).map((s) => s.trim()).filter(Boolean);
                    factNode = (
                      <>
                        <span style={{ flex: 1 }}>R1: {parts[0] || "—"}</span>
                        <span style={{ flex: 1, color: "var(--text2)" }}>R2: {parts.slice(1).join(" ") || "—"}</span>
                      </>
                    );
                  } else {
                    factNode = <span style={{ flex: 1 }}>{d.fact}</span>;
                  }
                  return (
                    <div
                      key={i}
                      style={{ display: "flex", alignItems: "baseline", gap: ".75rem", padding: ".4rem .5rem", borderRadius: 6, background: "rgba(255,255,255,.03)", fontSize: ".82rem", lineHeight: 1.4 }}
                    >
                      <span style={{ fontSize: ".7rem", fontWeight: 700, color: "var(--text3)", minWidth: "1.4rem", flexShrink: 0 }}>{i + 1}.</span>
                      {factNode}
                      <span style={{ fontWeight: 700, color: "var(--accent2)", flexShrink: 0, paddingLeft: ".25rem" }}>{d.name}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          </div>

          <div className="tool-cols-aside">
            <div className="bingo-step">
              <h3>
                Preview{" "}
                {checkedResponses.length > 0 && (
                  <span style={{ fontWeight: 400, textTransform: "none", letterSpacing: 0, fontSize: ".78rem", color: "var(--text3)" }}>
                    (exactly what will print)
                  </span>
                )}
              </h3>
              {checkedResponses.length > 0 ? (
                <div className="bingo-preview-wrap">
                  {splitMode && splitInfo ? (
                    <>
                      <p style={{ fontSize: ".75rem", fontWeight: 700, color: "var(--text3)", marginBottom: ".3rem" }}>ROUND 1</p>
                      <BingoGrid cells={cardCells.r1!} title={title.toUpperCase() + " · R1"} />
                      <p style={{ fontSize: ".75rem", fontWeight: 700, color: "var(--text3)", margin: ".7rem 0 .3rem" }}>ROUND 2</p>
                      <BingoGrid cells={cardCells.r2!} title={title.toUpperCase() + " · R2"} />
                    </>
                  ) : (
                    <BingoGrid cells={cardCells.single!} title={title.toUpperCase()} />
                  )}
                </div>
              ) : (
                <p style={{ fontSize: ".82rem", color: "var(--text3)" }}>
                  Upload a CSV and select some responses to see the bingo card here.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
      </div>
    </div>
  );
}
