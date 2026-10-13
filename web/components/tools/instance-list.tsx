"use client";

import Link from "next/link";
import { useTransition } from "react";
import { deleteToolInstance, type ToolType } from "@/lib/actions/tool-instances";

export type ToolInstanceRow = {
  id: string;
  title: string;
  exchange_id: string | null;
  updated_at: string;
};

export function InstanceList({
  toolType,
  routeSegment,
  instances,
  exchangeNameById,
}: {
  toolType: ToolType;
  routeSegment: string;
  instances: ToolInstanceRow[];
  exchangeNameById: Map<string, string>;
}) {
  const [isPending, startTransition] = useTransition();

  if (!instances.length) {
    return (
      <div className="el-card p-8 text-center">
        <p className="el-muted text-sm">None yet — create one above.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {instances.map((inst) => {
        const scopeLabel = inst.exchange_id ? exchangeNameById.get(inst.exchange_id) ?? "Unknown exchange" : "Standalone";
        return (
          <div key={inst.id} className="el-card flex items-center justify-between gap-3 p-4">
            <Link href={`/tools/${routeSegment}/${inst.id}`} className="min-w-0 flex-1">
              <p className="truncate font-medium">{inst.title}</p>
              <p className="el-muted text-xs">
                {scopeLabel} · updated {new Date(inst.updated_at).toLocaleDateString()}
              </p>
            </Link>
            <button
              type="button"
              disabled={isPending}
              onClick={() => {
                if (confirm(`Delete "${inst.title}"? This cannot be undone.`)) {
                  startTransition(() => {
                    void deleteToolInstance(inst.id, toolType);
                  });
                }
              }}
              className="el-btn-outline"
              style={{ padding: ".4rem .7rem", fontSize: ".8rem", color: "var(--accent5)" }}
            >
              Delete
            </button>
          </div>
        );
      })}
    </div>
  );
}
