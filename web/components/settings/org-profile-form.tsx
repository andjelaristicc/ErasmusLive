"use client";

import { useState } from "react";
import { updateOrgProfile, type OrgProfileInput } from "@/lib/actions/org";

export function OrgProfileForm({ initial }: { initial: OrgProfileInput }) {
  const [values, setValues] = useState<OrgProfileInput>(initial);
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function field(key: keyof OrgProfileInput) {
    return {
      value: values[key] ?? "",
      onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
        setValues((v) => ({ ...v, [key]: e.target.value }));
        setSaved(false);
      },
    };
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const result = await updateOrgProfile(values);
    setPending(false);
    if (result.error) setError(result.error);
    else setSaved(true);
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label className="el-label">Organization name</label>
          <input className="el-input" required {...field("name")} placeholder="e.g. Youth Bridge NGO" />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="el-label">Contact email</label>
          <input
            className="el-input"
            type="email"
            {...field("contact_email")}
            placeholder="e.g. hello@youthbridge.org"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="el-label">Location</label>
          <input className="el-input" {...field("location")} placeholder="e.g. Zagreb" />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="el-label">Country</label>
          <input className="el-input" {...field("country")} placeholder="e.g. Croatia" />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label className="el-label">Legal controller name</label>
          <input
            className="el-input"
            {...field("legal_controller_name")}
            placeholder="e.g. Brezn e.V."
          />
          <p className="el-muted">Shown on the public application form and document upload pages.</p>
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="el-label">Legal controller address</label>
          <input
            className="el-input"
            {...field("legal_controller_address")}
            placeholder="e.g. Heinrich-Böll-Str. 49, 81829 München"
          />
        </div>
      </div>

      {error && <p className="el-error">{error}</p>}

      <div className="flex items-center gap-3">
        <button type="submit" disabled={pending} className="el-btn self-start">
          {pending ? "Saving..." : "Save organization details"}
        </button>
        {saved && <span className="text-sm" style={{ color: "var(--accent3)" }}>Saved.</span>}
      </div>
    </form>
  );
}
