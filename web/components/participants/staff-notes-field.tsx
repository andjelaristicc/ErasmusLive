"use client";

import { useState } from "react";
import { saveParticipantStaffNotes } from "@/lib/actions/participants";

export function StaffNotesField({
  participantId,
  exchangeId,
  initialValue,
}: {
  participantId: string;
  exchangeId: string;
  initialValue: string | null;
}) {
  const [notes, setNotes] = useState(initialValue ?? "");
  const [saved, setSaved] = useState(false);

  async function handleBlur() {
    const result = await saveParticipantStaffNotes(participantId, exchangeId, notes);
    if (result?.ok) {
      setSaved(true);
      setTimeout(() => setSaved(false), 1500);
    }
  }

  return (
    <div className="el-card flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Internal staff notes</h3>
        {saved && <span className="el-muted" style={{ color: "var(--success)" }}>Saved</span>}
      </div>
      <p className="el-muted">
        Our own opinion/observations on this participant — never shown to them, never touched by
        CSV import.
      </p>
      <textarea
        className="el-input"
        rows={3}
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        onBlur={handleBlur}
        placeholder="e.g. great energy in workshops, needs a reminder about curfew..."
      />
    </div>
  );
}
