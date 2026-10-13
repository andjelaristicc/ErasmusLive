"use client";

import { useActionState } from "react";
import Link from "next/link";
import { login } from "@/lib/actions/auth";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, undefined);

  return (
    <form action={action} className="flex flex-col gap-4">
      <h1 className="text-xl font-bold">Log in</h1>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="email" className="el-label">
          Email
        </label>
        <input id="email" name="email" type="email" required className="el-input" />
        {state?.errors?.email && <p className="el-error">{state.errors.email[0]}</p>}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="password" className="el-label">
          Password
        </label>
        <input id="password" name="password" type="password" required className="el-input" />
        {state?.errors?.password && <p className="el-error">{state.errors.password[0]}</p>}
      </div>

      {state?.message && <p className="el-error">{state.message}</p>}

      <button type="submit" disabled={pending} className="el-btn mt-1">
        {pending ? "Logging in..." : "Log in"}
      </button>

      <p className="el-muted text-center">
        No account?{" "}
        <Link href="/signup" className="font-semibold text-[var(--accent2)] hover:underline">
          Sign up
        </Link>
      </p>
    </form>
  );
}
