import { getUploadLinkInfo } from "@/lib/actions/participant-documents";
import { ParticipantUploadView } from "@/components/participants/participant-upload-view";

export default async function ParticipantUploadPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const info = await getUploadLinkInfo(token);

  if (!info) {
    return (
      <div className="el-card" style={{ maxWidth: 480, margin: "3rem auto", textAlign: "center", padding: "2rem" }}>
        <h2>Not found</h2>
        <p className="el-muted">This upload link is invalid or has expired.</p>
      </div>
    );
  }

  const expiresLabel = new Date(info.expiresAt).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <div className="el-card flex flex-col gap-5" style={{ maxWidth: 480, margin: "2rem auto", padding: "1.75rem" }}>
      <div>
        <h1 style={{ margin: 0, fontFamily: "var(--font-display)", fontWeight: 800, fontStretch: "118%", fontSize: 24, lineHeight: "30px" }}>
          Upload your documents
        </h1>
        <p className="el-muted mt-2">
          Hi {info.participantName}! This is the upload page for {info.exchangeName}.
        </p>
        <p className="el-muted mt-2">
          Please upload your invoices or receipts and your boarding passes or tickets for the travel
          cost reimbursement. Accepted: PDF, JPG, PNG, HEIC and WebP, up to 15 MB per file.
        </p>
      </div>

      <ParticipantUploadView token={token} initialDocuments={info.documents} />

      <p className="el-muted">This link works until {expiresLabel}.</p>

      <p className="el-muted" style={{ fontSize: 12 }}>
        Your files are encrypted as soon as you upload them. Only the organizers can open them.
        Controller: {info.controllerName}
        {info.controllerAddress ? `, ${info.controllerAddress}` : ""}.
      </p>
    </div>
  );
}
