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

          <div className="el-card overflow-x-auto p-3">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-[var(--text3)]">
                  {headers.map((h) => (
                    <th key={h} className="px-2 py-1 font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 5).map((row, i) => (
                  <tr key={i}>
                    {headers.map((h) => (
                      <td key={h} className="px-2 py-1 text-[var(--text2)]">
                        {row[h]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {rows.length > 5 && (
              <p className="el-muted mt-2">...and {rows.length - 5} more rows.</p>
            )}
          </div>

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
        <div className="el-card p-4 text-sm">
          <p className="text-[var(--accent3)]">
            Imported {result.inserted} participant{result.inserted === 1 ? "" : "s"}.
          </p>
          {result.skipped > 0 && (
            <p className="el-error">{result.skipped} row(s) skipped.</p>
          )}
          {result.warnings.length > 0 && (
            <ul className="mt-2 list-disc pl-5 text-[var(--text2)]">
              {result.warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
