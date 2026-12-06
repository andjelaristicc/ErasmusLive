"use server";

import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";

export async function listFormTemplates() {
  const membership = await requireActiveMembership();
  const supabase = await createClient();
  const { data } = await supabase
    .from("form_templates")
    .select("id, name, kind")
    .eq("org_id", membership.orgId)
    .order("created_at", { ascending: false });
  return data ?? [];
}

/** Saves a snapshot of the form's current content as a reusable, immutable template. */
export async function saveFormAsTemplate(formId: string, name: string) {
  const membership = await requireActiveMembership();
  const supabase = await createClient();

  const { data: form } = await supabase
    .from("application_forms")
    .select("kind, title, intro_text, questions, requires_guardian_consent_under_age")
    .eq("id", formId)
    .maybeSingle();
  if (!form) return { error: "Form not found." };

  const { error } = await supabase.from("form_templates").insert({
    org_id: membership.orgId,
    name: name.trim() || form.title,
    kind: form.kind,
    title: form.title,
    intro_text: form.intro_text,
    questions: form.questions,
    requires_guardian_consent_under_age: form.requires_guardian_consent_under_age,
  });

  if (error) {
    console.error("[saveFormAsTemplate]", error);
    return { error: "Could not save the template." };
  }
  return { ok: true };
}
