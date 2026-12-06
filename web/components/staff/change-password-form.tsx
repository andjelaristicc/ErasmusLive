"use client";

import { useActionState } from "react";
import { changePassword } from "@/lib/actions/auth";

export function ChangePasswordForm() {
  const [state, action, pending] = useActionState(changePassword, undefined);

  return (
    <form action={action} className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="password" className="el-label">
            New password
          </label>
          <input id="password" name="password" type="password" required minLength={8} className="el-input" />
          {state?.errors?.password && <p className="el-error">{state.errors.password[0]}</p>}
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="confirmPassword" className="el-label">
            Confirm new password
          </label>
          <input
            id="confirmPassword"
            name="confirmPassword"
            type="password"
            required
            minLength={8}
            className="el-input"
          />
          {state?.errors?.confirmPassword && <p className="el-error">{state.errors.confirmPassword[0]}</p>}
        </div>
      </div>

      {state?.message && (
        <p className={state.ok ? "text-sm" : "el-error"} style={state.ok ? { color: "var(--accent3)" } : undefined}>
          {state.message}
        </p>
      )}

      <button type="submit" disabled={pending} className="el-btn-outline self-start">
        {pending ? "Changing..." : "Change password"}
      </button>
    </form>
  );
}
