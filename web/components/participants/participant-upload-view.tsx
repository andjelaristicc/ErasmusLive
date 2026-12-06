"use client";

import { useState } from "react";
import { submitParticipantDocument } from "@/lib/actions/participant-documents";

const DOCUMENT_TYPE_LABELS: Record<string, string> = {
  invoice_receipt: "Invoice or receipt",
  boarding_pass: "Boarding pass or ticket",
  other: "Other",
};

export function ParticipantUploadView({
  token,
  initialDocuments,
}: {
  token: string;
  initialDocuments: { id: string; document_type: string; file_name: string; created_at: string }[];
}) {
  const [documentType, setDocumentType] = useState("invoice_receipt");
  const [files, setFiles] = useState<FileList | null>(null);
  const [documents, setDocuments] = useState(initialDocuments);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!files || files.length === 0) {
      setError("Choose at least one file.");
      return;
    }
    setPending(true);
    setError(null);

    const formData = new FormData();
    formData.set("document_type", documentType);
    Array.from(files).forEach((f) => formData.append("files", f));

    const result = await submitParticipantDocument(token, formData);
    setPending(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    setDocuments((prev) => [
      ...Array.from(files).map((f, i) => ({
        id: `local-${Date.now()}-${i}`,
        document_type: documentType,
        file_name: f.name,
        created_at: new Date().toISOString(),
      })),
      ...prev,
    ]);
    setFiles(null);
    (e.target as HTMLFormElement).reset();
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label className="el-label">What are you uploading?</label>
        <select className="el-input" value={documentType} onChange={(e) => setDocumentType(e.target.value)}>
          <option value="invoice_receipt">Invoice or receipt</option>
          <option value="boarding_pass">Boarding pass or ticket</option>
          <option value="other">Other</option>
        </select>
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="el-label">Choose files</label>
        <input
          type="file"
          multiple
          accept=".pdf,.jpg,.jpeg,.png,.heic,.webp"
          className="el-input"
          onChange={(e) => setFiles(e.target.files)}
        />
      </div>

      {error && <p className="el-error">{error}</p>}

      <button type="submit" className="el-btn" disabled={pending}>
        {pending ? "Uploading..." : "Upload"}
      </button>

      <div className="flex flex-col gap-2">
        <label className="el-label">Already uploaded</label>
        {documents.length === 0 ? (
          <p className="el-muted">Nothing yet.</p>
        ) : (
          <ul className="flex flex-col gap-1.5 text-sm">
            {documents.map((d) => (
              <li key={d.id} className="flex items-center justify-between" style={{ color: "var(--text2)" }}>
                <span>{d.file_name}</span>
                <span className="el-muted">{DOCUMENT_TYPE_LABELS[d.document_type] ?? d.document_type}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </form>
  );
}
