import { getForm } from "@/lib/actions/application-forms";
import { createClient } from "@/lib/supabase/server";

/** Shared by every Responses-side page so they all render the same FormHeader. */
export async function getFormHeaderProps(exchangeId: string, formId: string) {
  const supabase = await createClient();
  const [form, { count: responseCount }] = await Promise.all([
    getForm(formId),
    supabase
      .from("applications")
      .select("id", { count: "exact", head: true })
      .eq("application_form_id", formId)
      .is("deleted_at", null),
  ]);

  return {
    formId: form.id,
    exchangeId,
    title: form.title,
    kind: form.kind,
    initialIsOpen: form.is_open,
    initialClosesAt: form.closes_at,
    publicUrl: `${process.env.NEXT_PUBLIC_APP_URL}/apply/${formId}`,
    previewUrl: `${process.env.NEXT_PUBLIC_APP_URL}/exchanges/${exchangeId}/forms/${formId}/preview`,
    responseCount: responseCount ?? 0,
  };
}
