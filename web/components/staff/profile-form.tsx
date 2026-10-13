"use client";

import { useState } from "react";
import { updateMemberProfile, type MemberProfileInput } from "@/lib/actions/org";

export function ProfileForm({
  orgMemberId,
  initial,
}: {
  orgMemberId: string;
  initial: MemberProfileInput;
}) {
  const [values, setValues] = useState<MemberProfileInput>(initial);
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function field(key: keyof MemberProfileInput) {
    return {
      value: values[key] ?? "",
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        setValues((v) => ({ ...v, [key]: e.target.value }));
        setSaved(false);
      },
    };
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const result = await updateMemberProfile(orgMemberId, values);
    setPending(false);
    if (result.error) setError(result.error);
    else setSaved(true);
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label className="el-label">Full name</label>
          <input className="el-input" {...field("full_name")} placeholder="e.g. Ana Horvat" />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="el-label">Phone</label>
          <input className="el-input" {...field("phone")} placeholder="e.g. +385 91 234 5678" />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="el-label">Nationality</label>
          <input className="el-input" {...field("nationality")} placeholder="e.g. Croatian" />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="el-label">Dietary restrictions</label>
          <input className="el-input" {...field("dietary_restrictions")} placeholder="e.g. Vegetarian" />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="el-label">Allergies</label>
          <input className="el-input" {...field("allergies")} placeholder="e.g. Peanuts" />
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <label className="el-label">Notes</label>
        <textarea className="el-input" rows={2} {...field("notes")} />
      </div>

      {error && <p className="el-error">{error}</p>}

      <div className="flex items-center gap-3">
        <button type="submit" disabled={pending} className="el-btn self-start">
          {pending ? "Saving..." : "Save profile"}
        </button>
        {saved && <span className="text-sm" style={{ color: "var(--accent3)" }}>Saved.</span>}
      </div>
    </form>
  );
}
