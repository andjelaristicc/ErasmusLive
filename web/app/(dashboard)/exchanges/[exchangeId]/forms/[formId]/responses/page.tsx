import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { getForm } from "@/lib/actions/application-forms";
import { getFormHeaderProps } from "@/lib/applications/form-header-data";
import { FormHeader } from "@/components/applications/form-header";
import { ResponsesSubTabs } from "@/components/applications/responses-subtabs";
import { ResponsesSummary } from "@/components/applications/responses-summary";
import type { Question } from "@/lib/applications/types";
import type { Json } from "@/types/database.types";

export default async function ResponsesSummaryPage({
  params,
}: {
  params: Promise<{ exchangeId: string; formId: string }>;
}) {
  const { exchangeId, formId } = await params;
  await requireActiveMembership();
  const supabase = await createClient();

  const [{ data: applications }, form, headerProps] = await Promise.all([
    supabase
      .from("applications")
      .select("id, status, answers")
      .eq("application_form_id", formId)
      .is("deleted_at", null),
    getForm(formId),
    getFormHeaderProps(exchangeId, formId),
  ]);

  // File answers live in application_documents, not in `answers` — counted
  // separately so the file_upload summary card shows a real number.
  const ids = (applications ?? []).map((a) => a.id);
  const { data: documents } = ids.length
    ? await supabase.from("application_documents").select("question_id").in("application_id", ids).is("deleted_at", null)
    : { data: [] };
  const documentCountsByQuestion: Record<string, number> = {};
  for (const d of documents ?? []) {
    if (!d.question_id) continue;
    documentCountsByQuestion[d.question_id] = (documentCountsByQuestion[d.question_id] ?? 0) + 1;
  }

  return (
    <div className="flex flex-col gap-3">
      <FormHeader {...headerProps} />
      <ResponsesSubTabs exchangeId={exchangeId} formId={formId} />

      <ResponsesSummary
        questions={(form.questions as unknown as Question[]) ?? []}
        applications={(applications ?? []).map((a) => ({
          id: a.id,
          status: a.status,
          answers: (a.answers ?? {}) as Record<string, Json>,
        }))}
        exchangeId={exchangeId}
        formId={formId}
        documentCountsByQuestion={documentCountsByQuestion}
      />
    </div>
  );
}
