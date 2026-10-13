"use client";

import { useState } from "react";
import { createLiveSession } from "@/lib/actions/live-sessions";

export function NewSessionForm({
  exchangeId,
  exchanges,
}: {
  exchangeId: string | null;
  /** Only passed on the global /live page — lets the presenter pick which exchange (if any) this session belongs to. */
  exchanges?: { id: string; name: string }[];
}) {
  const [title, setTitle] = useState("");
  const [selectedExchangeId, setSelectedExchangeId] = useState(exchangeId ?? "");
  const [pending, setPending] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    await createLiveSession(exchanges ? selectedExchangeId || null : exchangeId, title);
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-3">
      <div className="flex flex-col gap-1.5">
        <label style={{ fontSize: ".82rem", color: "var(--text2)", fontWeight: 600 }}>Session title</label>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Day 1 icebreaker poll"
          required
          className="input-field"
          style={{ margin: 0 }}
        />
      </div>
      {exchanges && (
        <div className="flex flex-col gap-1.5">
          <label style={{ fontSize: ".82rem", color: "var(--text2)", fontWeight: 600 }}>Exchange</label>
          <select
            className="input-field"
            style={{ margin: 0, width: "auto" }}
            value={selectedExchangeId}
            onChange={(e) => setSelectedExchangeId(e.target.value)}
          >
            <option value="">Standalone (no exchange)</option>
            {exchanges.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.name}
              </option>
            ))}
          </select>
        </div>
      )}
      <button type="submit" disabled={pending} className="btn">
        {pending ? "Creating..." : "+ New session"}
      </button>
    </form>
  );
}
