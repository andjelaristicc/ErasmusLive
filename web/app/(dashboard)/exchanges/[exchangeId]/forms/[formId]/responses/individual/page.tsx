import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { getForm } from "@/lib/actions/application-forms";
import { getFormHeaderProps } from "@/lib/applications/form-header-data";
import { FormHeader } from "@/components/applications/form-header";
import { ResponsesSubTabs } from "@/components/applications/responses-subtabs";
import { IndividualResponseBrowser } from "@/components/applications/individual-response-browser";
import type { Question } from "@/lib/applications/types";

export default async function ResponsesIndividualPage({
  params,
  searchParams,
}: {
  params: Promise<{ exchangeId: string; formId: string }>;
  searchParams: Promise<{ id?: string }>;
}) {
  const { exchangeId, formId } = await params;
  const { id } = await searchParams;
  const membership = await requireActiveMembership();
  const supabase = await createClient();

  const [{ data: applications }, form, headerProps] = await Promise.all([
    supabase
      .from("applications")
      .select(
        "id, applicant_name, applicant_email, applicant_dob, is_minor, status, flagged, answers, guardian_name, guardian_email, guardian_relationship, guardian_consent_confirmed_at, decision_notes, submitted_at",
      )
      .eq("application_form_id", formId)
      .is("deleted_at", null)
      .order("submitted_at", { ascending: false }),
    getForm(formId),
    getFormHeaderProps(exchangeId, formId),
  ]);

  const ids = (applications ?? []).map((a) => a.id);
  const { data: documents } = await supabase
    .from("application_documents")
    .select("id, application_id, question_id, document_type, file_name, created_at")
    .in("application_id", ids)
    .is("deleted_at", null);

  const documentsByApplication: Record<string, NonNullable<typeof documents>> = {};
  for (const d of documents ?? []) {
    (documentsByApplication[d.application_id] ??= []).push(d);
  }

  const foundIndex = (applications ?? []).findIndex((a) => a.id === id);
  const initialIndex = foundIndex === -1 ? 0 : foundIndex;

  return (
    <div className="flex flex-col gap-3">
      <FormHeader {...headerProps} />
      <ResponsesSubTabs exchangeId={exchangeId} formId={formId} />

      {!applications || applications.length === 0 ? (
        <p className="el-muted">No responses yet.</p>
      ) : (
        <IndividualResponseBrowser
          exchangeId={exchangeId}
          formId={formId}
          formKind={form.kind}
          applications={applications}
          documentsByApplication={documentsByApplication}
          questions={(form.questions as unknown as Question[]) ?? []}
          canSeeSensitive={membership.role === "owner" || membership.role === "admin"}
          initialIndex={initialIndex}
        />
      )}
    </div>
  );
}
