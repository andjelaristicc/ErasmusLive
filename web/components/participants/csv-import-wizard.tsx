"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Papa from "papaparse";
import { importParticipants, type ImportRow, type ImportMapping } from "@/lib/actions/participants";

const FIELD_OPTIONS = [
  { value: "ignore", label: "Ignore this column" },
  { value: "full_name", label: "Full name" },
  { value: "country", label: "Country" },
  { value: "email", label: "Email" },
  { value: "phone", label: "Phone" },
  { value: "role", label: "Role" },
  { value: "arrival_at", label: "Arrival (YYYY-MM-DD HH:mm)" },
  { value: "departure_at", label: "Departure (YYYY-MM-DD HH:mm)" },
  { value: "notes", label: "Notes" },
  { value: "custom", label: "Keep as custom field" },
];

function guessField(header: string): string {
  const h = header.toLowerCase();
  if (h.includes("name")) return "full_name";
  if (h.includes("country") || h.includes("nationality")) return "country";
  if (h.includes("email")) return "email";
  if (h.includes("phone") || h.includes("tel")) return "phone";
  if (h.includes("arriv")) return "arrival_at";
  if (h.includes("depart") || h.includes("leav")) return "departure_at";
  if (h.includes("note") || h.includes("comment") || h.includes("allerg")) return "notes";
  return "custom";
}

export function CsvImportWizard({ exchangeId }: { exchangeId: string }) {
  const router = useRouter();
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [mapping, setMapping] = useState<ImportMapping>({});
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{ inserted: number; skipped: number; warnings: string[] } | null>(
    null,
  );

  function handleFile(file: File) {
    Papa.parse<ImportRow>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const parsedHeaders = results.meta.fields ?? [];
        setHeaders(parsedHeaders);
        setRows(results.data);
        const guessed: ImportMapping = {};
        parsedHeaders.forEach((h) => (guessed[h] = guessField(h)));
        setMapping(guessed);
        setResult(null);
      },
    });
  }

  async function handleImport() {
    setPending(true);
    const res = await importParticipants(exchangeId, rows, mapping);
    setResult(res);
    setPending(false);
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <label className="el-label mb-1.5 block">CSV file</label>
        <input
          type="file"
          accept=".csv"
          onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
          className="el-input"
        />
        <p className="el-muted mt-2">
          Export your Google Form responses as CSV, then upload it here. No column will be
          lost — anything you don&apos;t map lands in a custom field on each participant.
        </p>
      </div>

      {headers.length > 0 && (
        <>
          <div>
            <h3 className="mb-3 text-sm font-semibold">Map columns ({rows.length} rows found)</h3>
            <div className="flex flex-col gap-2">
              {headers.map((h) => (
                <div key={h} className="flex items-center gap-3">
                  <span className="w-48 truncate text-sm text-[var(--text2)]" title={h}>
                    {h}
                  </span>
                  <select
                    className="el-input"
                    value={mapping[h] ?? "custom"}
                    onChange={(e) => setMapping({ ...mapping, [h]: e.target.value })}
                  >
                    {FIELD_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>

          <div className="el-table-wrap">
            <table className="el-table">
              <thead>
                <tr>
                  {headers.map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 5).map((row, i) => (
                  <tr key={i}>
                    {headers.map((h) => (
                      <td key={h} className="text-[var(--text2)]">
                        {row[h]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length > 5 && <p className="el-muted">...and {rows.length - 5} more rows.</p>}

          <button
            type="button"
            onClick={handleImport}
            disabled={pending}
            className="el-btn self-start"
          >
            {pending ? "Importing..." : `Import ${rows.length} rows`}
          </button>
        </>
      )}

      {result && (
        <div className="flex flex-col gap-3">
          {result.inserted > 0 && (
            <div className="el-toast" role="status">
              <div className="el-toast-icon">
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
              </div>
              <div className="el-toast-content">
                <div className="el-toast-title">Imported</div>
                <div className="el-toast-body">
                  <span className="num">{result.inserted}</span> participant
                  {result.inserted === 1 ? "" : "s"} added.
                </div>
              </div>
            </div>
          )}

          {(result.skipped > 0 || result.warnings.length > 0) && (
            <div className="el-banner" role="alert">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                style={{ flex: "none", marginTop: 2 }}
              >
                <circle cx="12" cy="12" r="9.5" />
                <path d="M12 7v6M12 16.5v.5" />
              </svg>
              <div className="el-banner-content">
                {result.skipped > 0 && (
                  <div className="el-banner-title">
                    <span className="num">{result.skipped}</span> row
                    {result.skipped === 1 ? "" : "s"} skipped
                  </div>
                )}
                {result.warnings.length > 0 && (
                  <div className="el-banner-body">
                    <ul className="list-disc pl-5">
                      {result.warnings.map((w, i) => (
                        <li key={i}>{w}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
