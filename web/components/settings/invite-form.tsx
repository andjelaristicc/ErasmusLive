"use client";

import { useActionState } from "react";
import { inviteMember } from "@/lib/actions/org";

export function InviteForm() {
  const [state, action, pending] = useActionState(inviteMember, undefined);

  return (
    <form action={action} className="flex flex-wrap items-end gap-3">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="email" className="el-label">
          Email
        </label>
        <input id="email" name="email" type="email" required className="el-input" />
        {state?.errors?.email && <p className="el-error">{state.errors.email[0]}</p>}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="role" className="el-label">
          Role
        </label>
        <select id="role" name="role" defaultValue="staff" className="el-input">
          <option value="staff">Staff</option>
          <option value="admin">Admin</option>
        </select>
      </div>

      <button type="submit" disabled={pending} className="el-btn">
        {pending ? "Sending..." : "Send invite"}
      </button>

      {state?.message && <p className="el-muted w-full">{state.message}</p>}
    </form>
  );
}
