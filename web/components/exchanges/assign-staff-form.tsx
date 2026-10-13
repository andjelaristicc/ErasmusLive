"use client";

import { useState, useTransition } from "react";
import { setExchangeStaffRole, type ExchangeStaffRole } from "@/lib/actions/exchange-staff";

type Member = { id: string; email: string | null; full_name?: string | null; role: string };

export function AssignStaffForm({
  exchangeId,
  availableMembers,
}: {
  exchangeId: string;
  availableMembers: Member[];
}) {
  const [memberId, setMemberId] = useState(availableMembers[0]?.id ?? "");
  const [role, setRole] = useState<ExchangeStaffRole>("facilitator");
  const [isPending, startTransition] = useTransition();

  if (!availableMembers.length) {
    return (
      <p className="el-muted text-sm">
        Everyone in your organization is already assigned to this exchange. Invite more people from{" "}
        <span className="font-medium">Organization settings</span>.
      </p>
    );
  }

  return (
    <form
      className="flex flex-col gap-3 sm:flex-row sm:items-end"
      onSubmit={(e) => {
        e.preventDefault();
        if (!memberId) return;
        startTransition(() => setExchangeStaffRole(exchangeId, memberId, role));
      }}
    >
      <div className="flex flex-1 flex-col gap-1.5">
        <label className="el-label">Org member</label>
        <select className="el-input" value={memberId} onChange={(e) => setMemberId(e.target.value)}>
          {availableMembers.map((m) => (
            <option key={m.id} value={m.id}>
              {m.full_name || m.email || m.role} ({m.role})
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1.5 sm:w-44">
        <label className="el-label">Role on this exchange</label>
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
