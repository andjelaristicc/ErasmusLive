"use client";

import { useEffect, useRef, useState } from "react";
import { updateToolInstanceData } from "@/lib/actions/tool-instances";

/**
 * Debounced autosave for a tool instance's data blob. Runs as a proper
 * effect (not inside a setState updater) — see slide-builder.tsx's history:
 * calling a server action from inside setState's updater is impure and can
 * run twice, which previously corrupted in-flight edits there.
 */
export function useAutosave(instanceId: string, data: unknown) {
  const isFirstRef = useRef(true);
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");

  useEffect(() => {
    if (isFirstRef.current) {
      isFirstRef.current = false;
      return;
    }
    setStatus("saving");
    const handle = setTimeout(() => {
      updateToolInstanceData(instanceId, data).then(() => {
        setStatus("saved");
        setTimeout(() => setStatus("idle"), 1500);
      });
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, 500);
    return () => clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(data)]);

  return status;
}
