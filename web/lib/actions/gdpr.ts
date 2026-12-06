"use server";

import { revalidatePath } from "next/cache";
import { requireActiveMembership, requireUser } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";

/** GDPR Art. 15 — subject access request: a full dump of what this app holds on one applicant. */
export async function exportApplicantData(applicationId: string) {
  const membership = await requireActiveMembership();
  if (membership.role !== "owner" && membership.role !== "admin") {
    return { error: "Only owners and admins can export applicant data." };
  }
  const user = await requireUser();
  const supabase = await createClient();

  const { data: application } = await supabase.from("applications").select("*").eq("id", applicationId).maybeSingle();
  if (!application) return { error: "Application not found." };

  const { data: sensitive } = await supabase
    .from("application_sensitive_data")
    .select("dietary_info, health_accessibility")
    .eq("application_id", applicationId)
    .maybeSingle();

  const { data: documents } = await supabase
    .from("application_documents")
    .select("document_type, file_name, mime_type, size_bytes, created_at")
    .eq("application_id", applicationId)
    .is("deleted_at", null);

  await supabase.from("application_access_log").insert({
    application_id: applicationId,
    org_id: membership.orgId,
    actor_user_id: user.id,
    action: "exported",
  });

  return {
    data: {
      application,
      sensitive_data: sensitive ?? null,
      documents: documents ?? [],
      exported_at: new Date().toISOString(),
    },
  };
}

/**
 * GDPR Art. 17 — right to erasure. Deletes documents from storage and
 * redacts personal/sensitive content, but keeps a tombstone row (status +
 * dates survive) so acceptance/rejection counts don't silently change.
 */
export async function eraseApplication(applicationId: string) {
  const membership = await requireActiveMembership();
  if (membership.role !== "owner" && membership.role !== "admin") {
    return { error: "Only owners and admins can erase applicant data." };
  }
  const user = await requireUser();
  const supabase = await createClient();

  const { data: application } = await supabase
    .from("applications")
    .select("exchange_id, application_form_id")
    .eq("id", applicationId)
    .maybeSingle();
  if (!application) return { error: "Application not found." };

  const { data: documents } = await supabase
    .from("application_documents")
    .select("id, storage_path")
    .eq("application_id", applicationId)
    .is("deleted_at", null);

  if (documents && documents.length > 0) {
    await supabase.storage.from("application-documents").remove(documents.map((d) => d.storage_path));
    await supabase
      .from("application_documents")
      .update({ deleted_at: new Date().toISOString(), storage_path: "" })
      .eq("application_id", applicationId);
  }

  await supabase
    .from("application_sensitive_data")
    .update({ dietary_info: null, health_accessibility: null })
    .eq("application_id", applicationId);

  await supabase
    .from("applications")
    .update({
      answers: {},
      applicant_name: "[erased]",
      applicant_email: "[erased]",
      applicant_dob: null,
      guardian_name: null,
      guardian_email: null,
      guardian_relationship: null,
      decision_notes: null,
      deleted_at: new Date().toISOString(),
    })
    .eq("id", applicationId);

  await supabase.from("application_access_log").insert({
    application_id: applicationId,
    org_id: membership.orgId,
    actor_user_id: user.id,
    action: "erased",
  });

  revalidatePath(`/exchanges/${application.exchange_id}/forms/${application.application_form_id}/responses`);
  return { ok: true };
}
