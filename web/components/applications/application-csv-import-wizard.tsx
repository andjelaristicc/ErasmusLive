"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Papa from "papaparse";
import {
  importApplicationResponses,
  type ImportRow,
  type ApplicationImportMapping,
} from "@/lib/actions/applications-import";
import { SENSITIVE_TYPES, type Question } from "@/lib/applications/types";

const STOPWORDS = new Set([
  "what",
  "your",
  "have",
  "with",
  "that",
  "this",
  "about",
  "please",
  "during",
  "status",
  "date",
  "time",
  "number",
  "needs",
  "issue",
  "issues",
  "contact",
  "from",
  "only",
  "words",
]);

function significantWords(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 4 && !STOPWORDS.has(w));
}

function guessField(header: string, questions: Question[], claimed: Set<string>): string {
  const h = header.toLowerCase();
  if (h.includes("email")) return "applicant_email";
  if (h.includes("birth") || h.includes("dob")) return "applicant_dob";
  if (h.includes("name") && !h.includes("username")) return "applicant_name";

  const headerWords = significantWords(header);
  for (const q of questions) {
    if (q.type === "page_break" || claimed.has(q.id)) continue;
    const labelWords = significantWords(q.label);
    if (labelWords.some((w) => headerWords.includes(w))) {
      claimed.add(q.id);
      return q.id;
    }
  }
  return "ignore";
}

export function ApplicationCsvImportWizard({ formId, questions }: { formId: string; questions: Question[] }) {
  const router = useRouter();
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [mapping, setMapping] = useState<ApplicationImportMapping>({});
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{ inserted: number; skipped: number; warnings: string[] } | null>(null);

  const realQuestions = questions.filter((q) => q.type !== "page_break");

  const fieldOptions = [
    { value: "ignore", label: "Ignore this column" },
    { value: "applicant_name", label: "Full name" },
    { value: "applicant_email", label: "Email" },
    { value: "applicant_dob", label: "Date of birth" },
    ...realQuestions.map((q) => ({
      value: q.id,
      label: `${q.label || "Untitled question"}${SENSITIVE_TYPES.has(q.type) ? " (sensitive — GDPR-logged)" : ""}`,
    })),
  ];

  function handleFile(file: File) {
    Papa.parse<ImportRow>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const parsedHeaders = results.meta.fields ?? [];
        setHeaders(parsedHeaders);
        setRows(results.data);
        const claimed = new Set<string>();
        const guessed: ApplicationImportMapping = {};
        parsedHeaders.forEach((h) => (guessed[h] = guessField(h, realQuestions, claimed)));
        setMapping(guessed);
        setResult(null);
      },
    });
  }

  async function handleImport() {
    setPending(true);
    const res = await importApplicationResponses(formId, rows, mapping);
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
          For a CSV shaped like this form — e.g. a historical Google Forms export of past
          applicants. Each row becomes an accepted application and a participant; no email is sent.
          Unmapped columns are simply left out, nothing is guessed into the wrong field.
        </p>
      </div>

      {headers.length > 0 && (
        <>
          <div>
            <h3 className="mb-3 text-sm font-semibold">Map columns ({rows.length} rows found)</h3>
            <div className="flex flex-col gap-2">
              {headers.map((h) => (
                <div key={h} className="flex items-center gap-3">
                  <span className="w-56 truncate text-sm text-[var(--text2)]" title={h}>
                    {h}
                  </span>
                  <select
                    className="el-input"
                    value={mapping[h] ?? "ignore"}
                    onChange={(e) => setMapping({ ...mapping, [h]: e.target.value })}
                  >
                    {fieldOptions.map((opt) => (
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

          <button type="button" onClick={handleImport} disabled={pending} className="el-btn self-start">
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
                  <span className="num">{result.inserted}</span> application
                  {result.inserted === 1 ? "" : "s"} added and accepted as participants.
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
                    <span className="num">{result.skipped}</span> row{result.skipped === 1 ? "" : "s"} skipped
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
