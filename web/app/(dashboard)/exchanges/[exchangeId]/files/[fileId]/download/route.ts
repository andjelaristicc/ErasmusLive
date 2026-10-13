import { NextResponse } from "next/server";
import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ fileId: string }> },
) {
  const { fileId } = await params;
  await requireActiveMembership();
  const supabase = await createClient();

  const { data: file } = await supabase
    .from("files")
    .select("storage_path")
    .eq("id", fileId)
    .maybeSingle();

  if (!file) {
    return new Response("Not found", { status: 404 });
  }

  const { data, error } = await supabase.storage
    .from("exchange-files")
    .createSignedUrl(file.storage_path, 60);

  if (error || !data) {
    return new Response("Not found", { status: 404 });
  }

  return NextResponse.redirect(data.signedUrl);
}
