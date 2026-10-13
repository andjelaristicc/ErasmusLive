"use client";

import { useTransition } from "react";
import { updateMemberRole, type OrgRole } from "@/lib/actions/org";

export function MemberRoleSelect({ orgMemberId, role }: { orgMemberId: string; role: OrgRole }) {
  const [isPending, startTransition] = useTransition();

  return (
    <select
      className="el-input"
      style={{ width: "auto" }}
      defaultValue={role}
      disabled={isPending}
      onChange={(e) => {
        const role = e.target.value as OrgRole;
        startTransition(() => {
          void updateMemberRole(orgMemberId, role);
        });
      }}
    >
      <option value="owner">Owner</option>
      <option value="admin">Admin</option>
      <option value="staff">Staff</option>
    </select>
  );
}
