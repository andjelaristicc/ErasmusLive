"use client";

import { useState } from "react";
import Link from "next/link";
import { useAutosave } from "@/lib/tools/use-autosave";

export function Nicknames({
  instanceId,
  title,
  initialData,
}: {
  instanceId: string;
  title: string;
  initialData: { names?: string[] };
}) {
  const [names, setNames] = useState<string[]>(
    initialData.names?.length ? initialData.names : Array.from({ length: 25 }, () => ""),
  );
  const saveStatus = useAutosave(instanceId, { names });

  function updateName(i: number, val: string) {
    setNames((prev) => prev.map((n, j) => (j === i ? val : n)));
  }

  function addRow() {
    setNames((prev) => [...prev, ""]);
  }

  function removeRow(i: number) {
    setNames((prev) => prev.filter((_, j) => j !== i));
  }

  const filled = names.map((n) => n.trim()).filter(Boolean);

  function printList() {
    if (!filled.length) return;
    const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Nicknames</title><style>
    @page{size:A4 portrait;margin:0}
    *{box-sizing:border-box;margin:0;padding:0}
    html,body{width:100%;height:100%;background:#fff;color:#111;font-family:'Segoe UI',Arial,sans-serif}
    body{padding:18mm}
    .grid{columns:2;column-gap:3.5rem;font-size:1.55rem;line-height:2.1;font-weight:700}
    .item{break-inside:avoid}
  </style></head><body><div class="grid">${filled.map((n) => `<div class="item">${n}</div>`).join("")}</div></body></html>`;
    const win = window.open("", "_blank");
    if (!win) {
      alert("Pop-up blocked. Please allow pop-ups and try again.");
      return;
    }
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 400);
  }

  return (
    <div style={{ margin: "-1.5rem" }}>
      <div className="bingo-header">
        <Link href="/tools/nicknames" className="btn btn-outline btn-sm">
          ← Nicknames
        </Link>
        <h2>{title}</h2>
        <span style={{ fontSize: ".7rem", color: "var(--text3)" }}>
          {saveStatus === "saving" ? "Saving…" : saveStatus === "saved" ? "✓ Saved" : ""}
        </span>
      </div>
      <div className="bingo-body">
        <div className="bingo-inner" style={{ maxWidth: 1000 }}>
          <div className="tool-cols">
            <div className="bingo-step" style={{ display: "block" }}>
              <h3>Enter names</h3>
              <p style={{ fontSize: ".8rem", color: "var(--text2)", marginBottom: "1rem" }}>
                Type one name per line. The preview on the right updates live as you type.
              </p>
              <div style={{ display: "flex", flexDirection: "column", gap: ".45rem" }}>
                {names.map((n, i) => (
                  <div key={i} style={{ display: "flex", alignItems: "center", gap: ".4rem" }}>
                    <span style={{ fontSize: ".72rem", color: "var(--text3)", minWidth: "1.4rem", textAlign: "right", flexShrink: 0 }}>
                      {i + 1}
                    </span>
                    <input
                      type="text"
                      className="input-field"
                      placeholder={`Name ${i + 1}`}
                      style={{ margin: 0, padding: ".4rem .65rem", fontSize: ".88rem" }}
                      value={n}
                      onChange={(e) => updateName(i, e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={() => removeRow(i)}
                      style={{ background: "none", border: "none", color: "var(--text3)", cursor: "pointer", fontSize: "1rem", padding: "0 .25rem", lineHeight: 1 }}
                      title="Remove"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
              <button type="button" className="btn btn-outline btn-sm" style={{ marginTop: ".75rem" }} onClick={addRow}>
                + Add name
              </button>
            </div>

            <div className="tool-cols-aside">
              <div className="bingo-step" style={{ display: "block" }}>
                <h3>Preview</h3>
                {filled.length > 0 ? (
                  <>
                    <div
                      style={{
                        background: "#fff",
                        borderRadius: 10,
                        padding: "1.5rem 1.75rem",
                        fontFamily: "'Segoe UI',Arial,sans-serif",
                        color: "#111",
                        columns: 2,
                        columnGap: "2.5rem",
                        fontSize: "1.3rem",
                        fontWeight: 700,
                        lineHeight: 1.9,
                      }}
                    >
                      {filled.map((n, i) => (
                        <div key={i}>{n}</div>
                      ))}
                    </div>
                    <button type="button" className="btn" style={{ marginTop: "1rem", width: "100%" }} onClick={printList}>
                      🖨️ Print
                    </button>
                  </>
                ) : (
                  <p style={{ fontSize: ".82rem", color: "var(--text3)" }}>
                    Names you enter on the left will show up here, ready to print.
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
