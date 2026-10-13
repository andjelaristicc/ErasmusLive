"use client";

import { removeMember } from "@/lib/actions/org";

export function RemoveMemberButton({ orgMemberId, name }: { orgMemberId: string; name: string }) {
  return (
    <form
      action={removeMember.bind(null, orgMemberId)}
      onSubmit={(e) => {
        if (!confirm(`Remove ${name} from your organization? They'll lose access immediately.`)) {
          e.preventDefault();
        }
      }}
    >
      <button type="submit" className="el-btn-outline" style={{ color: "var(--accent5)" }}>
        Remove from organization
      </button>
    </form>
  );
}
