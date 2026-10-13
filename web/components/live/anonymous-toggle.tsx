"use client";

import { useState } from "react";
import { setAnonymous } from "@/lib/actions/live-sessions";

export function AnonymousToggle({ sessionId, initial }: { sessionId: string; initial: boolean }) {
  const [checked, setChecked] = useState(initial);
  return (
    <label style={{ display: "flex", alignItems: "center", gap: ".5rem", cursor: "pointer", userSelect: "none" }}>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => {
          setChecked(e.target.checked);
          setAnonymous(sessionId, e.target.checked);
        }}
        style={{ accentColor: "var(--accent)", width: 15, height: 15 }}
      />
      <span style={{ fontSize: ".82rem", color: "var(--text2)" }}>Anonymous responses</span>
    </label>
  );
}
