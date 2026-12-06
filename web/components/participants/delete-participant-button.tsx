"use client";

import { deleteParticipant } from "@/lib/actions/participants";

export function DeleteParticipantButton({
  participantId,
  exchangeId,
}: {
  participantId: string;
  exchangeId: string;
}) {
  return (
    <form
      action={deleteParticipant.bind(null, participantId, exchangeId)}
      onSubmit={(e) => {
        if (!confirm("Remove this participant?")) e.preventDefault();
      }}
    >
      <button
        type="submit"
        className="el-btn-outline"
        style={{ color: "var(--accent5)", borderColor: "var(--accent5)" }}
      >
        Remove participant
      </button>
    </form>
  );
}
