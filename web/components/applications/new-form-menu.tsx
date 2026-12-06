"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createForm } from "@/lib/actions/application-forms";

export function NewFormMenu({
  exchangeId,
  templates,
}: {
  exchangeId: string;
  templates: { id: string; name: string; kind: "application" | "generic" }[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [templateId, setTemplateId] = useState(templates[0]?.id ?? "");

  async function handleCreate(options: { kind: "application" | "generic"; fromTemplateId?: string }) {
    setCreating(true);
    const form = await createForm(exchangeId, options);
    router.push(`/exchanges/${exchangeId}/forms/${form.id}`);
  }

  if (!open) {
    return (
      <button type="button" className="el-btn" style={{ height: 32, fontSize: 13 }} onClick={() => setOpen(true)}>
        + New form
      </button>
    );
  }

  return (
    <div className="el-card flex flex-col gap-2 p-4" style={{ maxWidth: 360 }}>
      <button
        type="button"
        className="el-btn"
        style={{ height: 32, fontSize: 13 }}
        disabled={creating}
        onClick={() => handleCreate({ kind: "generic" })}
      >
        Blank form
      </button>
      <button
        type="button"
        className="el-btn-outline"
        style={{ height: 32, fontSize: 13 }}
        disabled={creating}
        onClick={() => handleCreate({ kind: "application" })}
      >
        Application form
      </button>

      {templates.length > 0 && (
        <div className="flex gap-2 items-center">
          <select className="el-input" value={templateId} onChange={(e) => setTemplateId(e.target.value)} style={{ flex: 1 }}>
            {templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="el-btn-outline"
            style={{ height: 32, fontSize: 13 }}
            disabled={creating || !templateId}
            onClick={() => {
              const t = templates.find((tpl) => tpl.id === templateId);
              if (t) handleCreate({ kind: t.kind, fromTemplateId: t.id });
            }}
          >
            Use template
          </button>
        </div>
      )}

      <button
        type="button"
        className="el-muted"
        style={{ alignSelf: "flex-end", background: "none", border: 0, padding: 0, cursor: "pointer", textDecoration: "underline" }}
        onClick={() => setOpen(false)}
      >
        Cancel
      </button>
    </div>
  );
}
