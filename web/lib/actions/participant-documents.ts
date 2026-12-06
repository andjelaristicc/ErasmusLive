"use server";

import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const MAX_DOC_SIZE_BYTES = 15 * 1024 * 1024;
const LINK_VALID_DAYS = 90;

export type DocumentType = "invoice_receipt" | "boarding_pass" | "other";

/** Staff: create or replace the single active upload link for a participant — generating a new one invalidates any previously shared link. */
export async function generateUploadLink(participantId: string): Promise<{ url?: string; error?: string }> {
  const membership = await requireActiveMembership();
  const supabase = await createClient();

  const { data: participant } = await supabase
    .from("participants")
    .select("exchange_id")
    .eq("id", participantId)
    .maybeSingle();
  if (!participant) return { error: "Participant not found." };

  const token = randomUUID();
  const expiresAt = new Date(Date.now() + LINK_VALID_DAYS * 24 * 60 * 60 * 1000).toISOString();

  const { error } = await supabase.from("participant_upload_links").upsert(
    {
      org_id: membership.orgId,
      exchange_id: participant.exchange_id,
      participant_id: participantId,
      token,
      expires_at: expiresAt,
    },
    { onConflict: "participant_id" },
  );

  if (error) {
    console.error("[generateUploadLink]", error);
    return { error: "Could not generate a link." };
  }

  revalidatePath(`/participants/${participantId}`);
  return { url: `${process.env.NEXT_PUBLIC_APP_URL}/upload/${token}` };
}

/** Public: resolve a token to who it's for and what's already been uploaded. Returns null for an invalid or expired token. */
export async function getUploadLinkInfo(token: string) {
  const admin = createAdminClient();

  const { data: link } = await admin
    .from("participant_upload_links")
    .select("org_id, participant_id, exchange_id, expires_at")
    .eq("token", token)
    .maybeSingle();
  if (!link || new Date(link.expires_at) <= new Date()) return null;

  const [{ data: participant }, { data: exchange }, { data: org }, { data: documents }] = await Promise.all([
    admin.from("participants").select("full_name").eq("id", link.participant_id).maybeSingle(),
    admin.from("exchanges").select("name").eq("id", link.exchange_id).maybeSingle(),
    admin.from("organizations").select("name, legal_controller_name, legal_controller_address").eq("id", link.org_id).maybeSingle(),
    admin
      .from("participant_documents")
      .select("id, document_type, file_name, created_at")
      .eq("participant_id", link.participant_id)
      .is("deleted_at", null)
      .order("created_at", { ascending: false }),
  ]);
  if (!participant) return null;

  return {
    participantName: participant.full_name,
    exchangeName: exchange?.name ?? "the exchange",
    expiresAt: link.expires_at,
    controllerName: org?.legal_controller_name || org?.name || "the organizer",
    controllerAddress: org?.legal_controller_address ?? null,
    documents: documents ?? [],
  };
}

export type SubmitDocumentResult = { ok?: true; error?: string };

/**
 * Public, unauthenticated upload — same posture as submitApplication():
 * the service-role client does the actual write, and authorization (a
 * valid, unexpired token) is reimplemented here in plain code since the
 * uploader never has a Supabase session.
 */
export async function submitParticipantDocument(token: string, formData: FormData): Promise<SubmitDocumentResult> {
  const admin = createAdminClient();

  const { data: link } = await admin
    .from("participant_upload_links")
    .select("org_id, exchange_id, participant_id, expires_at")
    .eq("token", token)
    .maybeSingle();
  if (!link) return { error: "This upload link is invalid." };
  if (new Date(link.expires_at) <= new Date()) return { error: "This upload link has expired." };

  const documentType = String(formData.get("document_type") ?? "other") as DocumentType;
  const files = formData.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length === 0) return { error: "Choose at least one file." };
  for (const file of files) {
    if (file.size > MAX_DOC_SIZE_BYTES) return { error: `"${file.name}" is too large (max 15MB).` };
  }

  for (const file of files) {
    const storagePath = `${link.org_id}/${link.participant_id}/${randomUUID()}-${file.name}`;
    const { error: uploadError } = await admin.storage
      .from("participant-documents")
      .upload(storagePath, file, { contentType: file.type || undefined });
    if (uploadError) {
      console.error("[submitParticipantDocument] upload error:", uploadError);
      continue;
    }
    await admin.from("participant_documents").insert({
      org_id: link.org_id,
      exchange_id: link.exchange_id,
      participant_id: link.participant_id,
      document_type: documentType,
      storage_path: storagePath,
      file_name: file.name,
      mime_type: file.type || null,
      size_bytes: file.size,
    });
  }

  return { ok: true };
}

/** Staff: manually delete an uploaded document — not auto-deleted on download, so a partial/failed download can't lose it. */
export async function deleteParticipantDocument(
  documentId: string,
  participantId: string,
): Promise<{ error?: string }> {
  await requireActiveMembership();
  const supabase = await createClient();

  const { data: document } = await supabase
    .from("participant_documents")
    .select("storage_path")
    .eq("id", documentId)
    .maybeSingle();
  if (!document) return { error: "Document not found." };

  if (document.storage_path) {
    await supabase.storage.from("participant-documents").remove([document.storage_path]);
  }
  const { error } = await supabase
    .from("participant_documents")
    .update({ deleted_at: new Date().toISOString(), storage_path: "" })
    .eq("id", documentId);

  if (error) {
    console.error("[deleteParticipantDocument]", error);
    return { error: "Could not delete." };
  }

  revalidatePath(`/participants/${participantId}`);
  return {};
}
