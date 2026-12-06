import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { listForms } from "@/lib/actions/application-forms";
import { listFormTemplates } from "@/lib/actions/form-templates";
import { FormsList } from "@/components/applications/forms-list";
import { NewFormMenu } from "@/components/applications/new-form-menu";

export default async function FormsListPage({
  params,
}: {
  params: Promise<{ exchangeId: string }>;
}) {
  const { exchangeId } = await params;
  await requireActiveMembership();
  const supabase = await createClient();

  const [forms, templates] = await Promise.all([listForms(exchangeId), listFormTemplates()]);

  const formIds = forms.map((f) => f.id);
  const { data: applications } = formIds.length
    ? await supabase
        .from("applications")
        .select("application_form_id")
        .in("application_form_id", formIds)
        .is("deleted_at", null)
    : { data: [] };

  const responseCounts: Record<string, number> = {};
  for (const a of applications ?? []) {
    responseCounts[a.application_form_id] = (responseCounts[a.application_form_id] ?? 0) + 1;
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Forms</h2>
        <NewFormMenu exchangeId={exchangeId} templates={templates} />
      </div>

      <FormsList exchangeId={exchangeId} forms={forms} responseCounts={responseCounts} />
    </div>
  );
}
