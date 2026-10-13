"use client";

import { useActionState } from "react";
import type { FormState } from "@/lib/validation";

type ParticipantFormValues = {
  full_name?: string;
  country?: string | null;
  email?: string | null;
  phone?: string | null;
  role?: string;
  arrival_at?: string | null;
  departure_at?: string | null;
  notes?: string | null;
};

function toLocalInputValue(iso?: string | null) {
  if (!iso) return "";
  return iso.slice(0, 16);
}

export function ParticipantForm({
  action,
  defaultValues,
  submitLabel,
  compact,
}: {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  defaultValues?: ParticipantFormValues;
  submitLabel: string;
  compact?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);

  // On a failed submission, use what was actually typed (echoed back by the
  // action) instead of the original defaultValues — otherwise a rejected
  // arrival date wipes every other field the user just filled in, since
  // React resets uncontrolled form fields after any action submission.
  const values: Record<string, string> = state?.values ?? {
    full_name: defaultValues?.full_name ?? "",
    role: defaultValues?.role ?? "participant",
    country: defaultValues?.country ?? "",
    email: defaultValues?.email ?? "",
    phone: defaultValues?.phone ?? "",
    arrival_at: toLocalInputValue(defaultValues?.arrival_at),
    departure_at: toLocalInputValue(defaultValues?.departure_at),
    notes: defaultValues?.notes ?? "",
  };

  return (
    <form
      key={JSON.stringify(values)}
      action={formAction}
      className="flex flex-col gap-4"
    >
      <div className={compact ? "grid grid-cols-2 gap-3 md:grid-cols-4" : "flex flex-col gap-4"}>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="full_name" className="el-label">
            Full name
          </label>
          <input
            id="full_name"
            name="full_name"
            defaultValue={values.full_name}
            required
            className="el-input"
          />
          {state?.errors?.full_name && <p className="el-error">{state.errors.full_name[0]}</p>}
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="role" className="el-label">
            Role
          </label>
          <select id="role" name="role" defaultValue={values.role} className="el-input">
            <option value="participant">Participant</option>
            <option value="group_leader">Group leader</option>
            <option value="staff_observer">Staff / observer</option>
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="country" className="el-label">
            Country
          </label>
          <input id="country" name="country" defaultValue={values.country} className="el-input" />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="email" className="el-label">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            defaultValue={values.email}
            className="el-input"
          />
          {state?.errors?.email && <p className="el-error">{state.errors.email[0]}</p>}
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="phone" className="el-label">
            Phone
          </label>
          <input id="phone" name="phone" defaultValue={values.phone} className="el-input" />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="arrival_at" className="el-label">
            Arrival
          </label>
          <input
            id="arrival_at"
            name="arrival_at"
            type="datetime-local"
            defaultValue={values.arrival_at}
            className="el-input"
          />
          {state?.errors?.arrival_at && <p className="el-error">{state.errors.arrival_at[0]}</p>}
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="departure_at" className="el-label">
            Departure
          </label>
          <input
            id="departure_at"
            name="departure_at"
            type="datetime-local"
            defaultValue={values.departure_at}
            className="el-input"
          />
          {state?.errors?.departure_at && (
            <p className="el-error">{state.errors.departure_at[0]}</p>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="notes" className="el-label">
          Notes
        </label>
        <textarea
          id="notes"
          name="notes"
          rows={compact ? 2 : 3}
          defaultValue={values.notes}
          className="el-input"
        />
      </div>

      {state?.message && (
        <p className={state.ok ? "text-sm text-[var(--accent3)]" : "el-error"}>
          {state.message}
        </p>
      )}

      <button type="submit" disabled={pending} className="el-btn self-start">
        {pending ? "Saving..." : submitLabel}
      </button>
    </form>
  );
}
