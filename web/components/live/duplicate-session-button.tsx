"use client";

import { duplicateLiveSession } from "@/lib/actions/live-sessions";

export function DuplicateSessionButton({
  sessionId,
  exchangeId,
}: {
  sessionId: string;
  exchangeId: string | null;
}) {
  return (
    <form action={duplicateLiveSession.bind(null, sessionId, exchangeId)}>
      <button type="submit" className="btn btn-outline btn-sm">
        ⧉ Duplicate
      </button>
    </form>
  );
}
