import { NextResponse } from "next/server";
import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ participantId: string; documentId: string }> },
) {
  const { participantId, documentId } = await params;
  await requireActiveMembership();
  const supabase = await createClient();

  const { data: document } = await supabase
    .from("participant_documents")
    .select("storage_path")
    .eq("id", documentId)
    .eq("participant_id", participantId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!document) return new Response("Not found", { status: 404 });

  const { data, error } = await supabase.storage.from("participant-documents").createSignedUrl(document.storage_path, 60);
  if (error || !data) return new Response("Not found", { status: 404 });

  return NextResponse.redirect(data.signedUrl);
}
