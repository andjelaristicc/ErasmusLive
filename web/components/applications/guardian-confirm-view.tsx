"use client";

import { useState } from "react";
import { confirmGuardianConsent } from "@/lib/actions/applications";

export function GuardianConfirmView({
  token,
  applicantName,
  alreadyConfirmed,
}: {
  token: string;
  applicantName: string;
  alreadyConfirmed: boolean;
}) {
  const [message, setMessage] = useState<string | null>(
    alreadyConfirmed ? "This application has already been confirmed." : null,
  );
  const [pending, setPending] = useState(false);

  async function handleConfirm() {
    setPending(true);
    const res = await confirmGuardianConsent(token);
    setPending(false);
    setMessage(res.message);
  }

  return (
    <div className="el-card" style={{ maxWidth: 480, margin: "3rem auto", textAlign: "center", padding: "2rem" }}>
      <h2>Confirm consent for {applicantName}</h2>
      {message ? (
        <p className="el-muted">{message}</p>
      ) : (
        <>
          <p className="el-muted" style={{ marginBottom: "1rem" }}>
            By confirming, you consent as parent/guardian to the processing of {applicantName}&apos;s personal
            data for this Erasmus+ application, including any health, dietary, or accessibility information they
            provided.
          </p>
          <button type="button" className="btn el-btn-phone" onClick={handleConfirm} disabled={pending}>
            {pending ? "Confirming..." : "Yes, I confirm"}
          </button>
        </>
      )}
    </div>
  );
}
