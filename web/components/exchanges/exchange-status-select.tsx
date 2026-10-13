"use client";

import { useTransition } from "react";
import { setExchangeStatus, type ExchangeStatus } from "@/lib/actions/exchanges";

const LABELS: Record<ExchangeStatus, string> = {
  draft: "Draft",
  active: "Active",
  completed: "Completed",
  archived: "Archived",
};

const COLORS: Record<ExchangeStatus, string> = {
  draft: "var(--text3)",
  active: "var(--accent3)",
  completed: "var(--accent2)",
  archived: "var(--text3)",
};

export function ExchangeStatusSelect({
  exchangeId,
  status,
}: {
  exchangeId: string;
  status: ExchangeStatus;
}) {
  const [isPending, startTransition] = useTransition();

  return (
    <select
      className="el-input"
      style={{
        width: "auto",
        padding: ".3rem .6rem",
        fontSize: ".78rem",
        fontWeight: 600,
        color: COLORS[status],
        opacity: isPending ? 0.6 : 1,
      }}
      defaultValue={status}
      disabled={isPending}
      onChange={(e) => {
        const next = e.target.value as ExchangeStatus;
        startTransition(() => setExchangeStatus(exchangeId, next));
      }}
    >
      {(Object.keys(LABELS) as ExchangeStatus[]).map((s) => (
        <option key={s} value={s}>
          {LABELS[s]}
        </option>
      ))}
    </select>
  );
}
