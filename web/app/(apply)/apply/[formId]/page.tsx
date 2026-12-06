import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { ApplicationFormView } from "@/components/applications/application-form-view";
import type { Question } from "@/lib/applications/types";

export default async function ApplyPage({
  params,
}: {
  params: Promise<{ formId: string }>;
}) {
  const { formId } = await params;
  const supabase = await createClient();

  // Public read, no auth: relies on application_forms' "anyone can read an
  // open application form" policy (migration 0017/0020) — only returns a row
  // while is_open is true AND (no closes_at, or it's still in the future).
  const { data: form } = await supabase
    .from("application_forms")
    .select("exchange_id, title, intro_text, questions, kind, requires_guardian_consent_under_age")
    .eq("id", formId)
    .maybeSingle();

  if (!form) {
    const admin = createAdminClient();

    // Not found by form id — this URL might be a legacy "/apply/[exchangeId]"
    // link from before an exchange could have more than one form. Resolve it
    // to that exchange's oldest application-kind form and redirect, so
    // already-shared/bookmarked links keep working.
    const { data: byExchange } = await admin
      .from("application_forms")
      .select("id")
      .eq("exchange_id", formId)
      .eq("kind", "application")
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    if (byExchange) {
      redirect(`/apply/${byExchange.id}`);
    }

    // Peek with the admin client just to pick the right message (doesn't
    // exist vs not open yet vs deadline passed); no sensitive data either way.
    const { data: raw } = await admin
      .from("application_forms")
      .select("is_open, closes_at")
      .eq("id", formId)
      .maybeSingle();
    const pastDeadline = !!raw?.is_open && !!raw?.closes_at && new Date(raw.closes_at) <= new Date();

    return (
      <div className="el-card" style={{ maxWidth: 480, margin: "3rem auto", textAlign: "center", padding: "2rem" }}>
        <h2>{!raw ? "Not found" : pastDeadline ? "Closed" : "Not open"}</h2>
        <p className="el-muted">
          {!raw
            ? "This form link doesn't exist."
            : pastDeadline
              ? `This form closed on ${new Date(raw.closes_at!).toLocaleString()}.`
              : "This form isn't currently accepting submissions."}
        </p>
      </div>
    );
  }

  const { data: exchange } = await supabase
    .from("exchanges")
    .select("start_date")
    .eq("id", form.exchange_id)
    .maybeSingle();

  return (
    <ApplicationFormView
      formId={formId}
      kind={form.kind}
      title={form.title}
      introText={form.intro_text}
      questions={(form.questions as unknown as Question[]) ?? []}
      exchangeStartDate={exchange?.start_date ?? null}
      ageThreshold={form.requires_guardian_consent_under_age}
    />
  );
}
