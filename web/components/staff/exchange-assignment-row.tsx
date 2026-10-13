"use client";

import { useTransition } from "react";
import Link from "next/link";
import { setExchangeStaffRole, removeStaffFromExchange, type ExchangeStaffRole } from "@/lib/actions/exchange-staff";

const ROLE_LABELS: Record<ExchangeStaffRole, string> = {
  team_leader: "Team leader",
  facilitator: "Facilitator",
  logistics: "Logistics",
  support: "Support",
  other: "Other",
};

export function ExchangeAssignmentRow({
  exchangeId,
  exchangeName,
  orgMemberId,
  role,
}: {
  exchangeId: string;
  exchangeName: string;
  orgMemberId: string;
  role: ExchangeStaffRole;
}) {
  const [isPending, startTransition] = useTransition();

  return (
    <div className="flex items-center justify-between gap-3 py-2.5" style={{ borderBottom: "1px solid var(--border)" }}>
      <Link href={`/exchanges/${exchangeId}`} className="min-w-0 truncate font-medium" style={{ color: "var(--accent2)" }}>
        {exchangeName}
      </Link>
      <div className="flex shrink-0 items-center gap-1.5">
        <select
          className="el-input"
          style={{ width: "auto" }}
          defaultValue={role}
          disabled={isPending}
          onChange={(e) =>
            startTransition(() => setExchangeStaffRole(exchangeId, orgMemberId, e.target.value as ExchangeStaffRole))
          }
        >
          {(Object.keys(ROLE_LABELS) as ExchangeStaffRole[]).map((r) => (
            <option key={r} value={r}>
              {ROLE_LABELS[r]}
            </option>
          ))}
        </select>
        <button
          type="button"
          title={`Remove from ${exchangeName}`}
          disabled={isPending}
          onClick={() => {
            if (confirm(`Remove from ${exchangeName}?`)) {
              startTransition(() => removeStaffFromExchange(exchangeId, orgMemberId));
            }
          }}
          style={{ background: "none", border: "none", color: "var(--text3)", cursor: "pointer", padding: ".3rem .4rem", borderRadius: 6 }}
        >
          ✕
        </button>
      </div>
    </div>
  );
}
