"use client";

import { deleteLiveSession } from "@/lib/actions/live-sessions";

export function DeleteSessionButton({
  sessionId,
  exchangeId,
}: {
  sessionId: string;
  exchangeId: string | null;
}) {
  return (
    <form
      action={deleteLiveSession.bind(null, sessionId, exchangeId)}
      onSubmit={(e) => {
        if (!confirm("Delete this session? Responses will be lost too.")) e.preventDefault();
      }}
    >
      <button type="submit" className="btn btn-danger btn-sm">
        🗑
      </button>
    </form>
  );
}
