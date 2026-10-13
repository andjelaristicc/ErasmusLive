"use client";

import { useTransition } from "react";
import { setExchangeStaffRole, removeStaffFromExchange, type ExchangeStaffRole } from "@/lib/actions/exchange-staff";

const ROLE_LABELS: Record<ExchangeStaffRole, string> = {
  team_leader: "Team leader",
  facilitator: "Facilitator",
  logistics: "Logistics",
  support: "Support",
  other: "Other",
};

export function AssignedStaffRow({
  exchangeId,
  orgMemberId,
  name,
  role,
}: {
  exchangeId: string;
  orgMemberId: string;
  name: string;
  role: ExchangeStaffRole;
}) {
  const [isPending, startTransition] = useTransition();

  return (
    <div className="el-card flex items-center justify-between gap-3 p-3">
      <p className="min-w-0 flex-1 truncate font-medium">{name}</p>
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
          title="Remove from this exchange"
          disabled={isPending}
          onClick={() => {
            if (confirm(`Remove ${name} from this exchange's staff?`)) {
              startTransition(() => removeStaffFromExchange(exchangeId, orgMemberId));
            }
          }}
          style={{
            background: "none",
            border: "none",
            color: "var(--text3)",
            cursor: "pointer",
            padding: ".3rem .4rem",
            borderRadius: 6,
          }}
        >
          ✕
        </button>
      </div>
    </div>
  );
}
