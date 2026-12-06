import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { getForm } from "@/lib/actions/application-forms";
import { getFormHeaderProps } from "@/lib/applications/form-header-data";
import { FormHeader } from "@/components/applications/form-header";
import { ResponsesSubTabs } from "@/components/applications/responses-subtabs";
import { ResponsesSpreadsheet } from "@/components/applications/responses-spreadsheet";
import type { Question } from "@/lib/applications/types";
import type { Json } from "@/types/database.types";

export default async function ResponsesListPage({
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
      .select(
        "id, applicant_name, applicant_email, status, is_minor, flagged, answers, submitted_at, decision_notes",
      )
      .eq("application_form_id", formId)
      .is("deleted_at", null)
      .order("submitted_at", { ascending: false }),
    getForm(formId),
    getFormHeaderProps(exchangeId, formId),
  ]);

  const questions = (form.questions as unknown as Question[]) ?? [];
  const fileQuestionIds = questions.filter((q) => q.type === "file_upload").map((q) => q.id);
  const ids = (applications ?? []).map((a) => a.id);

  const { data: documents } =
    fileQuestionIds.length && ids.length
      ? await supabase
          .from("application_documents")
          .select("id, application_id, question_id, file_name")
          .in("application_id", ids)
          .in("question_id", fileQuestionIds)
          .is("deleted_at", null)
      : { data: [] };

  const filesByApplicationAndQuestion: Record<string, { id: string; file_name: string }[]> = {};
  for (const d of documents ?? []) {
    const key = `${d.application_id}:${d.question_id}`;
    (filesByApplicationAndQuestion[key] ??= []).push({ id: d.id, file_name: d.file_name });
  }

  return (
    <div className="flex flex-col gap-3">
      <FormHeader {...headerProps} />
      <ResponsesSubTabs exchangeId={exchangeId} formId={formId} />

      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold">All respondents</h2>
      </div>

      {!applications || applications.length === 0 ? (
        <p className="el-muted">No applications yet.</p>
      ) : (
        <ResponsesSpreadsheet
          exchangeId={exchangeId}
          formId={formId}
          formKind={form.kind}
          questions={questions}
          rows={applications.map((a) => ({
            ...a,
            answers: (a.answers ?? {}) as Record<string, Json>,
          }))}
          filesByApplicationAndQuestion={filesByApplicationAndQuestion}
        />
      )}
    </div>
  );
}
