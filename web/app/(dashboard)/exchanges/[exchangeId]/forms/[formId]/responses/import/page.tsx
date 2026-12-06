import { notFound } from "next/navigation";
import { requireActiveMembership } from "@/lib/dal";
import { getForm } from "@/lib/actions/application-forms";
import { getFormHeaderProps } from "@/lib/applications/form-header-data";
import { FormHeader } from "@/components/applications/form-header";
import { ResponsesSubTabs } from "@/components/applications/responses-subtabs";
import { ApplicationCsvImportWizard } from "@/components/applications/application-csv-import-wizard";
import type { Question } from "@/lib/applications/types";

export default async function ResponsesImportPage({
  params,
}: {
  params: Promise<{ exchangeId: string; formId: string }>;
}) {
  const { exchangeId, formId } = await params;
  await requireActiveMembership();

  const [form, headerProps] = await Promise.all([getForm(formId), getFormHeaderProps(exchangeId, formId)]);

  // Generic forms have no applicant identity to import against — nothing to
  // turn into a participant, so this page doesn't apply to them.
  if (form.kind !== "application") notFound();

  return (
    <div className="flex flex-col gap-3">
      <FormHeader {...headerProps} />
      <ResponsesSubTabs exchangeId={exchangeId} formId={formId} />

      <div className="el-card flex flex-col gap-4 p-5" style={{ maxWidth: 720 }}>
        <div>
          <h2 className="mb-1 text-base font-semibold">Import responses from CSV</h2>
          <p className="el-muted">
            Bring in a CSV of past applicants shaped like this form&apos;s questions — each row is
            created as an accepted application and a participant, without sending any email.
          </p>
        </div>
        <ApplicationCsvImportWizard formId={formId} questions={(form.questions as unknown as Question[]) ?? []} />
      </div>
    </div>
  );
}
