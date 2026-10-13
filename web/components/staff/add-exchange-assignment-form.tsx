"use client";

import { useState, useTransition } from "react";
import { setExchangeStaffRole, type ExchangeStaffRole } from "@/lib/actions/exchange-staff";

export function AddExchangeAssignmentForm({
  orgMemberId,
  availableExchanges,
}: {
  orgMemberId: string;
  availableExchanges: { id: string; name: string }[];
}) {
  const [exchangeId, setExchangeId] = useState(availableExchanges[0]?.id ?? "");
  const [role, setRole] = useState<ExchangeStaffRole>("facilitator");
  const [isPending, startTransition] = useTransition();

  if (!availableExchanges.length) {
    return <p className="el-muted text-sm">Already assigned to every active exchange.</p>;
  }

  return (
    <form
      className="flex flex-col gap-3 sm:flex-row sm:items-end"
      onSubmit={(e) => {
        e.preventDefault();
        if (!exchangeId) return;
        startTransition(() => setExchangeStaffRole(exchangeId, orgMemberId, role));
      }}
    >
      <div className="flex flex-1 flex-col gap-1.5">
        <label className="el-label">Exchange</label>
        <select className="el-input" value={exchangeId} onChange={(e) => setExchangeId(e.target.value)}>
          {availableExchanges.map((ex) => (
            <option key={ex.id} value={ex.id}>
              {ex.name}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1.5 sm:w-44">
        <label className="el-label">Role there</label>
        <select className="el-input" value={role} onChange={(e) => setRole(e.target.value as ExchangeStaffRole)}>
          <option value="team_leader">Team leader</option>
          <option value="facilitator">Facilitator</option>
          <option value="logistics">Logistics</option>
          <option value="support">Support</option>
          <option value="other">Other</option>
        </select>
      </div>
      <button type="submit" disabled={isPending} className="el-btn">
        {isPending ? "Assigning..." : "Assign"}
      </button>
    </form>
  );
}
