"use client";

import { useState } from "react";
import { createToolInstance, type ToolType } from "@/lib/actions/tool-instances";

export function NewInstanceForm({
  toolType,
  exchanges,
  placeholder,
}: {
  toolType: ToolType;
  exchanges: { id: string; name: string }[];
  placeholder: string;
}) {
  const [title, setTitle] = useState("");
  const [exchangeId, setExchangeId] = useState("");
  const [pending, setPending] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    await createToolInstance(toolType, exchangeId || null, title);
  }

  return (
    <form onSubmit={handleSubmit} className="el-card flex flex-wrap items-end gap-3 p-4">
      <div className="flex flex-col gap-1.5">
        <label className="el-label">Name</label>
        <input
          className="el-input"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={placeholder}
          required
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label className="el-label">Exchange</label>
        <select className="el-input" style={{ width: "auto" }} value={exchangeId} onChange={(e) => setExchangeId(e.target.value)}>
          <option value="">Standalone (no exchange)</option>
          {exchanges.map((ex) => (
            <option key={ex.id} value={ex.id}>
              {ex.name}
            </option>
          ))}
        </select>
      </div>
      <button type="submit" disabled={pending} className="el-btn">
        {pending ? "Creating..." : "+ New"}
      </button>
    </form>
  );
}
