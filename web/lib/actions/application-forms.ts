"use server";

import { revalidatePath } from "next/cache";
import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import type { Question } from "@/lib/applications/types";
import type { Json } from "@/types/database.types";

export async function listForms(exchangeId: string) {
  await requireActiveMembership();
  const supabase = await createClient();
  const { data } = await supabase
    .from("application_forms")
    .select("id, title, kind, is_open")
    .eq("exchange_id", exchangeId)
    .order("created_at", { ascending: true });
  return data ?? [];
}

export async function getForm(formId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.from("application_forms").select("*").eq("id", formId).single();
  if (error || !data) {
    console.error("[getForm]", error);
    throw new Error("Form not found.");
  }
  return data;
}

export async function createForm(
  exchangeId: string,
  options: { kind: "application" | "generic"; fromTemplateId?: string },
) {
  const membership = await requireActiveMembership();
  const supabase = await createClient();

  let base = {
    title: options.kind === "application" ? "Application form" : "Untitled form",
    intro_text: null as string | null,
    questions: [] as unknown as Json,
    requires_guardian_consent_under_age: 18,
  };

  if (options.fromTemplateId) {
    const { data: template } = await supabase
      .from("form_templates")
      .select("title, intro_text, questions, requires_guardian_consent_under_age")
      .eq("id", options.fromTemplateId)
      .maybeSingle();
    if (template) {
      base = {
        title: template.title,
        intro_text: template.intro_text,
        questions: template.questions,
        requires_guardian_consent_under_age: template.requires_guardian_consent_under_age,
      };
    }
  }

  const { data: created, error } = await supabase
    .from("application_forms")
    .insert({ org_id: membership.orgId, exchange_id: exchangeId, kind: options.kind, ...base })
    .select("*")
    .single();

  if (error || !created) {
    console.error("[createForm]", error);
    throw new Error("Could not create the form.");
  }

  revalidatePath(`/exchanges/${exchangeId}/forms`);
  return created;
}

export async function saveFormDetails(
  formId: string,
  exchangeId: string,
  title: string,
  introText: string,
  requiresGuardianConsentUnderAge: number,
) {
  await requireActiveMembership();
  const supabase = await createClient();

  await supabase
    .from("application_forms")
    .update({
      title: title.trim() || "Untitled form",
      intro_text: introText.trim() || null,
      requires_guardian_consent_under_age: requiresGuardianConsentUnderAge || 18,
    })
    .eq("id", formId);

  revalidatePath(`/exchanges/${exchangeId}/forms/${formId}`);
}

export async function saveQuestions(formId: string, questions: Question[]) {
  await requireActiveMembership();
  const supabase = await createClient();
  await supabase
    .from("application_forms")
    .update({ questions: questions as unknown as Json })
    .eq("id", formId);
  // No revalidatePath on purpose: fires on every builder edit, and
  // revalidating the route being actively edited races with local component
  // state — same reasoning as saveSlides() in lib/actions/live-sessions.ts.
}

export async function setFormOpen(formId: string, exchangeId: string, isOpen: boolean) {
  await requireActiveMembership();
  const supabase = await createClient();
  await supabase.from("application_forms").update({ is_open: isOpen }).eq("id", formId);
  revalidatePath(`/exchanges/${exchangeId}/forms/${formId}`);
  revalidatePath(`/exchanges/${exchangeId}/forms/${formId}/responses`);
}

export async function setFormClosesAt(formId: string, exchangeId: string, closesAt: string | null) {
  await requireActiveMembership();
  const supabase = await createClient();
  await supabase.from("application_forms").update({ closes_at: closesAt }).eq("id", formId);
  revalidatePath(`/exchanges/${exchangeId}/forms/${formId}`);
  revalidatePath(`/exchanges/${exchangeId}/forms/${formId}/responses`);
}
