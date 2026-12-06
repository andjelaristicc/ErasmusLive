import Link from "next/link";
import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { getForm } from "@/lib/actions/application-forms";
import { getFormHeaderProps } from "@/lib/applications/form-header-data";
import { FormHeader } from "@/components/applications/form-header";
import { ResponsesSubTabs } from "@/components/applications/responses-subtabs";
import { ResponsesQuestionPicker } from "@/components/applications/responses-question-picker";
import { SENSITIVE_TYPES, type Question } from "@/lib/applications/types";
import type { Json } from "@/types/database.types";

function formatAnswer(value: Json | undefined): string {
  if (value == null || value === "") return "—";
  if (Array.isArray(value)) return value.map(String).join(", ");
  return String(value);
}

export default async function ResponsesQuestionPage({
  params,
  searchParams,
}: {
  params: Promise<{ exchangeId: string; formId: string }>;
  searchParams: Promise<{ qid?: string }>;
}) {
  const { exchangeId, formId } = await params;
  const { qid } = await searchParams;
  await requireActiveMembership();
  const supabase = await createClient();

  const [form, headerProps] = await Promise.all([getForm(formId), getFormHeaderProps(exchangeId, formId)]);
  const questions = ((form.questions as unknown as Question[]) ?? []).filter((q) => q.type !== "page_break");
  const selected = questions.find((q) => q.id === qid) ?? questions[0];

  const { data: applications } = await supabase
    .from("applications")
    .select("id, applicant_name, answers")
    .eq("application_form_id", formId)
    .is("deleted_at", null)
    .order("applicant_name");

  let documentsByApplication: Record<string, { id: string; file_name: string }> = {};
  if (selected?.type === "file_upload") {
    const { data: docs } = await supabase
      .from("application_documents")
      .select("application_id, id, file_name")
      .eq("question_id", selected.id)
      .is("deleted_at", null);
    documentsByApplication = Object.fromEntries((docs ?? []).map((d) => [d.application_id, d]));
  }

  const responsesBase = `/exchanges/${exchangeId}/forms/${formId}/responses`;

  return (
    <div className="flex flex-col gap-3">
      <FormHeader {...headerProps} />
      <ResponsesSubTabs exchangeId={exchangeId} formId={formId} />

      {questions.length === 0 || !selected ? (
        <p className="el-muted">This form has no questions yet.</p>
      ) : (
        <>
          <ResponsesQuestionPicker questions={questions} exchangeId={exchangeId} formId={formId} currentQid={selected.id} />

          <div className="el-card flex flex-col gap-2">
            {SENSITIVE_TYPES.has(selected.type) ? (
              <p className="el-muted">
                This is special-category data, so it&apos;s only viewable per application — open an applicant&apos;s
                Individual view and use &ldquo;Reveal (logged)&rdquo;.
              </p>
            ) : !applications || applications.length === 0 ? (
              <p className="el-muted">No responses yet.</p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr style={{ textAlign: "left", color: "var(--text3)" }}>
                    <th>Applicant</th>
                    <th>Answer</th>
                  </tr>
                </thead>
                <tbody>
                  {applications.map((a) => {
                    const answers = (a.answers ?? {}) as Record<string, Json>;
                    const doc = documentsByApplication[a.id];
                    return (
                      <tr key={a.id} style={{ borderTop: "1px solid var(--border)" }}>
                        <td>
                          <Link href={`${responsesBase}/individual?id=${a.id}`}>{a.applicant_name}</Link>
                        </td>
                        <td>
                          {selected.type === "file_upload" ? (
                            doc ? (
                              <a href={`${responsesBase}/${a.id}/documents/${doc.id}/download`}>{doc.file_name}</a>
                            ) : (
                              "—"
                            )
                          ) : (
                            formatAnswer(answers[selected.id])
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  );
}
