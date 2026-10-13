"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { autoAssignByCountry } from "@/lib/actions/rooms";

export function AutoAssignButton({ exchangeId }: { exchangeId: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);

  async function handleClick() {
    setPending(true);
    setMessage(null);
    const result = await autoAssignByCountry(exchangeId);
    setPending(false);
    if (result.error) {
      setIsError(true);
      setMessage(result.error);
    } else {
      setIsError(false);
      setMessage(`Assigned ${result.assignedCount} participant${result.assignedCount === 1 ? "" : "s"} by country.`);
      router.refresh();
    }
  }

  return (
    <div className="flex items-center gap-3">
      <button type="button" disabled={pending} onClick={handleClick} className="el-btn-outline">
        {pending ? "Assigning..." : "Auto-assign by country"}
      </button>
      <span className="el-muted text-xs">Fills empty seats only — won&apos;t move anyone already assigned.</span>
      {message && <span className={isError ? "el-error" : "text-xs"} style={isError ? undefined : { color: "var(--accent3)" }}>{message}</span>}
    </div>
  );
}
