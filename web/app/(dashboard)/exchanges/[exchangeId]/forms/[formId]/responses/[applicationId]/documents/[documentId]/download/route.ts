import { NextResponse } from "next/server";
import { requireActiveMembership, requireUser } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ applicationId: string; documentId: string }> },
) {
  const { applicationId, documentId } = await params;
  const membership = await requireActiveMembership();
  const user = await requireUser();
  const supabase = await createClient();

  const { data: document } = await supabase
    .from("application_documents")
    .select("storage_path")
    .eq("id", documentId)
    .eq("application_id", applicationId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!document) return new Response("Not found", { status: 404 });

  const { data, error } = await supabase.storage
    .from("application-documents")
    .createSignedUrl(document.storage_path, 60);

  if (error || !data) return new Response("Not found", { status: 404 });

  await supabase.from("application_access_log").insert({
    application_id: applicationId,
    org_id: membership.orgId,
    actor_user_id: user.id,
    action: "downloaded_document",
  });

  return NextResponse.redirect(data.signedUrl);
}
