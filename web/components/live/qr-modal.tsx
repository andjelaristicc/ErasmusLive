"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

export function QrModal({ code, onClose }: { code: string; onClose: () => void }) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [url, setUrl] = useState("");

  useEffect(() => {
    const joinUrl = `${window.location.origin}/play?join=${code}`;
    setUrl(joinUrl);
    QRCode.toDataURL(joinUrl, { width: 220, margin: 1, color: { dark: "#000000", light: "#ffffff" } })
      .then(setDataUrl)
      .catch(() => setDataUrl(null));
  }, [code]);

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ textAlign: "center" }}>
        <h2>Scan to join</h2>
        <p>Scan the QR code or enter the code manually</p>
        <div style={{ background: "#fff", padding: "1.5rem", borderRadius: "var(--radius2)", marginBottom: "1.25rem", display: "inline-block" }}>
          {dataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={dataUrl} alt="QR code to join session" width={220} height={220} />
          ) : (
            <div style={{ width: 220, height: 220 }} />
          )}
        </div>
        <div style={{ fontSize: ".78rem", color: "var(--text3)", wordBreak: "break-all", marginBottom: ".75rem" }}>{url}</div>
        <div
          style={{
            fontSize: "2rem",
            fontWeight: 700,
            letterSpacing: "4px",
            color: "var(--accent2)",
            marginBottom: "1.25rem",
          }}
        >
          {code}
        </div>
        <button type="button" className="btn btn-outline" onClick={onClose}>
          ← Back to presentation
        </button>
      </div>
    </div>
  );
}
