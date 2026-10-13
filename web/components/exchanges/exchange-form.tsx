"use client";

import { useActionState } from "react";
import type { FormState } from "@/lib/validation";

type ExchangeFormValues = {
  name?: string;
  location?: string | null;
  country?: string | null;
  start_date?: string;
  end_date?: string;
};

export function ExchangeForm({
  action,
  defaultValues,
  submitLabel,
}: {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  defaultValues?: ExchangeFormValues;
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="name" className="el-label">
          Exchange name
        </label>
        <input
          id="name"
          name="name"
          defaultValue={defaultValues?.name}
          placeholder="e.g. Green Skills for Youth"
          required
          className="el-input"
        />
        {state?.errors?.name && <p className="el-error">{state.errors.name[0]}</p>}
      </div>

      <div className="flex gap-4">
        <div className="flex flex-1 flex-col gap-1.5">
          <label htmlFor="location" className="el-label">
            Location
          </label>
          <input
            id="location"
            name="location"
            defaultValue={defaultValues?.location ?? ""}
            placeholder="e.g. Novi Sad"
            className="el-input"
          />
        </div>
        <div className="flex flex-1 flex-col gap-1.5">
          <label htmlFor="country" className="el-label">
            Country
          </label>
          <input
            id="country"
            name="country"
            defaultValue={defaultValues?.country ?? ""}
            placeholder="e.g. Serbia"
            className="el-input"
          />
        </div>
      </div>

      <div className="flex gap-4">
        <div className="flex flex-1 flex-col gap-1.5">
          <label htmlFor="start_date" className="el-label">
            Start date
          </label>
          <input
            id="start_date"
            name="start_date"
            type="date"
            defaultValue={defaultValues?.start_date}
            required
            className="el-input"
          />
          {state?.errors?.start_date && (
            <p className="el-error">{state.errors.start_date[0]}</p>
          )}
        </div>
        <div className="flex flex-1 flex-col gap-1.5">
          <label htmlFor="end_date" className="el-label">
            End date
          </label>
          <input
            id="end_date"
            name="end_date"
            type="date"
            defaultValue={defaultValues?.end_date}
            required
            className="el-input"
          />
          {state?.errors?.end_date && <p className="el-error">{state.errors.end_date[0]}</p>}
        </div>
      </div>

      {state?.message && (
        <p className={state.ok ? "text-sm text-[var(--accent3)]" : "el-error"}>
          {state.message}
        </p>
      )}

      <button type="submit" disabled={pending} className="el-btn mt-1 self-start">
        {pending ? "Saving..." : submitLabel}
      </button>
    </form>
  );
}
