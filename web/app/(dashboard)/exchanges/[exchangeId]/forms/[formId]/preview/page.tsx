import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { ApplicationFormView } from "@/components/applications/application-form-view";
import type { Question } from "@/lib/applications/types";

export default async function FormPreviewPage({
  params,
}: {
  params: Promise<{ exchangeId: string; formId: string }>;
}) {
  const { exchangeId, formId } = await params;
  await requireActiveMembership();
  const supabase = await createClient();

  const { data: form } = await supabase
    .from("application_forms")
    .select("title, intro_text, questions, kind, requires_guardian_consent_under_age")
    .eq("id", formId)
    .maybeSingle();

  const { data: exchange } = await supabase
    .from("exchanges")
    .select("start_date")
    .eq("id", exchangeId)
    .maybeSingle();

  if (!form) {
    return (
      <div className="el-card" style={{ maxWidth: 480, margin: "3rem auto", textAlign: "center" }}>
        <h2>No form yet</h2>
        <p className="el-muted">Save the form builder at least once before previewing.</p>
      </div>
    );
  }

  return (
    <ApplicationFormView
      formId={formId}
      kind={form.kind}
      title={form.title}
      introText={form.intro_text}
      questions={(form.questions as unknown as Question[]) ?? []}
      exchangeStartDate={exchange?.start_date ?? null}
      ageThreshold={form.requires_guardian_consent_under_age}
      previewMode
    />
  );
}
