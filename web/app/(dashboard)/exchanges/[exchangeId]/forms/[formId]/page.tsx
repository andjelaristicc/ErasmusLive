import { getForm } from "@/lib/actions/application-forms";
import { getFormHeaderProps } from "@/lib/applications/form-header-data";
import { FormBuilder } from "@/components/applications/form-builder";
import { FormHeader } from "@/components/applications/form-header";
import type { Question } from "@/lib/applications/types";

export default async function FormBuilderPage({
  params,
}: {
  params: Promise<{ exchangeId: string; formId: string }>;
}) {
  const { exchangeId, formId } = await params;
  const [form, headerProps] = await Promise.all([getForm(formId), getFormHeaderProps(exchangeId, formId)]);

  return (
    <>
      <FormHeader {...headerProps} />
      <FormBuilder
        formId={form.id}
        exchangeId={exchangeId}
        initialTitle={form.title}
        initialIntroText={form.intro_text}
        initialQuestions={(form.questions as unknown as Question[]) ?? []}
        initialAgeThreshold={form.requires_guardian_consent_under_age}
      />
    </>
  );
}
