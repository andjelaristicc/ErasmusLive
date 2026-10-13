"use client";

import { useMemo, useState } from "react";
import { SessionList } from "@/components/live/session-list";
import type { SessionWithStats } from "@/lib/live/session-stats";

type SortField = "updated_at" | "created_at" | "title";

const FIELD_LABELS: Record<SortField, string> = {
  updated_at: "Last edited",
  created_at: "Date created",
  title: "Name",
};

export function SessionListControls({
  sessions,
  exchangeNameById,
}: {
  sessions: SessionWithStats[];
  exchangeNameById?: Map<string, string>;
}) {
  const [field, setField] = useState<SortField>("updated_at");
  const [asc, setAsc] = useState(false);

  const sorted = useMemo(() => {
    const copy = [...sessions];
    copy.sort((a, b) => {
      let cmp: number;
      if (field === "title") {
        cmp = a.title.localeCompare(b.title, undefined, { sensitivity: "base" });
      } else {
        cmp = new Date(a[field]).getTime() - new Date(b[field]).getTime();
      }
      return asc ? cmp : -cmp;
    });
    return copy;
  }, [sessions, field, asc]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <label className="el-label" style={{ margin: 0 }}>
          Sort by
        </label>
        <select
          className="el-input"
          style={{ width: "auto", padding: ".3rem .6rem", fontSize: ".82rem" }}
          value={field}
          onChange={(e) => setField(e.target.value as SortField)}
        >
          {(Object.keys(FIELD_LABELS) as SortField[]).map((f) => (
            <option key={f} value={f}>
              {FIELD_LABELS[f]}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="el-btn-outline"
          style={{ padding: ".3rem .6rem", fontSize: ".82rem" }}
          onClick={() => setAsc((v) => !v)}
          title={asc ? "Ascending" : "Descending"}
        >
          {asc ? "↑ Ascending" : "↓ Descending"}
        </button>
      </div>
      <SessionList sessions={sorted} exchangeNameById={exchangeNameById} />
    </div>
  );
}
