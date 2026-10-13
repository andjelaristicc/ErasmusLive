"use client";

import { useActionState } from "react";
import Link from "next/link";
import { signup } from "@/lib/actions/auth";

export function SignupForm() {
  const [state, action, pending] = useActionState(signup, undefined);

  return (
    <form action={action} className="flex flex-col gap-4">
      <h1 className="text-xl font-bold">Create an account</h1>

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
        {pending ? "Creating account..." : "Sign up"}
      </button>

      <p className="el-muted text-center">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-[var(--accent2)] hover:underline">
          Log in
        </Link>
      </p>
    </form>
  );
}
