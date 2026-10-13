"use client";

import { useActionState } from "react";
import { createOrganization } from "@/lib/actions/org";

export function CreateOrgForm() {
  const [state, action, pending] = useActionState(createOrganization, undefined);

  return (
    <form action={action} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="name" className="el-label">
          Organization name
        </label>
        <input
          id="name"
          name="name"
          placeholder="e.g. Youth Exchange Network"
          required
          className="el-input"
        />
        {state?.errors?.name && <p className="el-error">{state.errors.name[0]}</p>}
      </div>

      {state?.message && <p className="el-error">{state.message}</p>}

      <button type="submit" disabled={pending} className="el-btn mt-1">
        {pending ? "Creating..." : "Create organization"}
      </button>
    </form>
  );
}
