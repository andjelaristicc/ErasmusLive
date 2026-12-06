"use client";

import { useState, type ComponentProps } from "react";
import { ApplicationDetailView } from "@/components/applications/application-detail-view";
import type { Question } from "@/lib/applications/types";

type Application = ComponentProps<typeof ApplicationDetailView>["application"];
type AppDocument = ComponentProps<typeof ApplicationDetailView>["documents"][number];

export function IndividualResponseBrowser({
  exchangeId,
  formId,
  formKind,
  applications,
  documentsByApplication,
  questions,
  canSeeSensitive,
  initialIndex,
}: {
  exchangeId: string;
  formId: string;
  formKind: "application" | "generic";
  applications: Application[];
  documentsByApplication: Record<string, AppDocument[]>;
  questions: Question[];
  canSeeSensitive: boolean;
  initialIndex: number;
}) {
  const [index, setIndex] = useState(initialIndex);
  const current = applications[index];

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-end gap-2" style={{ fontSize: ".85rem" }}>
        <span className="el-muted">
          {index + 1} of {applications.length}
        </span>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          disabled={index === 0}
          onClick={() => setIndex((i) => i - 1)}
        >
          ← Previous
        </button>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          disabled={index === applications.length - 1}
          onClick={() => setIndex((i) => i + 1)}
        >
          Next →
        </button>
      </div>

      <ApplicationDetailView
        key={current.id}
        exchangeId={exchangeId}
        formId={formId}
        formKind={formKind}
        application={current}
        questions={questions}
        documents={documentsByApplication[current.id] ?? []}
        canSeeSensitive={canSeeSensitive}
      />
    </div>
  );
}
