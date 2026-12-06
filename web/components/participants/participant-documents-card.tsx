"use client";

import { useState } from "react";
import { generateUploadLink, deleteParticipantDocument } from "@/lib/actions/participant-documents";

const DOCUMENT_TYPE_LABELS: Record<string, string> = {
  invoice_receipt: "Invoice or receipt",
  boarding_pass: "Boarding pass or ticket",
  other: "Other",
};

export type ParticipantDocument = {
  id: string;
  document_type: string;
  file_name: string;
  created_at: string;
};

export function ParticipantDocumentsCard({
  participantId,
  initialUploadUrl,
  documents: initialDocuments,
}: {
  participantId: string;
  initialUploadUrl: string | null;
  documents: ParticipantDocument[];
}) {
  const [uploadUrl, setUploadUrl] = useState(initialUploadUrl);
  const [documents, setDocuments] = useState(initialDocuments);
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);

  async function handleGenerate() {
    setGenerating(true);
    const result = await generateUploadLink(participantId);
    setGenerating(false);
    if (result.url) setUploadUrl(result.url);
  }

  async function handleCopy() {
    if (!uploadUrl) return;
    await navigator.clipboard.writeText(uploadUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  async function handleDelete(documentId: string) {
    if (!confirm("Delete this document? This can't be undone.")) return;
    setPendingDelete(documentId);
    await deleteParticipantDocument(documentId, participantId);
    setDocuments((prev) => prev.filter((d) => d.id !== documentId));
    setPendingDelete(null);
  }

  return (
    <div className="el-card flex flex-col gap-3 p-4">
      <h3 className="el-eyebrow">Travel documents</h3>
      <p className="el-muted">
        Generate a link so this participant can upload invoices/receipts and boarding passes for
        travel cost reimbursement.
      </p>

      {uploadUrl ? (
        <div className="flex items-center gap-2">
          <span
            className="truncate"
            style={{ fontFamily: "var(--font-mono)", fontSize: 12, color: "var(--text2)" }}
            title={uploadUrl}
          >
            {uploadUrl}
          </span>
          <button type="button" className="el-btn-outline" style={{ flex: "none" }} onClick={handleCopy}>
            {copied ? "Copied!" : "Copy"}
          </button>
        </div>
      ) : (
        <button type="button" className="el-btn-outline self-start" onClick={handleGenerate} disabled={generating}>
          {generating ? "Generating..." : "Generate upload link"}
        </button>
      )}

      {documents.length > 0 && (
        <ul className="flex flex-col gap-1.5 text-sm">
          {documents.map((d) => (
            <li key={d.id} className="flex items-center justify-between gap-2">
              <span style={{ color: "var(--text2)" }}>{d.file_name}</span>
              <div className="flex items-center gap-2" style={{ flex: "none" }}>
                <span className="el-muted">{DOCUMENT_TYPE_LABELS[d.document_type] ?? d.document_type}</span>
                <a
                  className="el-muted hover:underline"
                  href={`/participants/${participantId}/documents/${d.id}/download`}
                >
                  Download
                </a>
                <button
                  type="button"
                  className="el-muted hover:underline"
                  style={{ background: "none", border: "none", padding: 0, cursor: "pointer" }}
                  onClick={() => handleDelete(d.id)}
                  disabled={pendingDelete === d.id}
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
