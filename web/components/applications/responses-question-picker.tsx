"use client";

import { useRouter } from "next/navigation";
import { QUESTION_TYPE_LABELS, type Question } from "@/lib/applications/types";

export function ResponsesQuestionPicker({
  questions,
  exchangeId,
  formId,
  currentQid,
}: {
  questions: Question[];
  exchangeId: string;
  formId: string;
  currentQid: string;
}) {
  const router = useRouter();

  return (
    <select
      className="input-field"
      value={currentQid}
      onChange={(e) => router.push(`/exchanges/${exchangeId}/forms/${formId}/responses/question?qid=${e.target.value}`)}
      style={{ maxWidth: 420 }}
    >
      {questions.map((q) => (
        <option key={q.id} value={q.id}>
          {q.label || QUESTION_TYPE_LABELS[q.type]}
        </option>
      ))}
    </select>
  );
}
