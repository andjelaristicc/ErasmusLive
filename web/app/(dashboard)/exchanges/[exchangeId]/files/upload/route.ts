import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { requireActiveMembership, requireUser } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";

// Vercel serverless functions cap request bodies well under this on some
// plans — flagged as a known constraint, not something to solve here.
const MAX_SIZE_BYTES = 15 * 1024 * 1024;

export async function POST(
  request: Request,
  { params }: { params: Promise<{ exchangeId: string }> },
) {
  const { exchangeId } = await params;
  const membership = await requireActiveMembership();
  const user = await requireUser();

  function redirectWithError(message: string) {
    const url = new URL(`/exchanges/${exchangeId}/files`, request.url);
    url.searchParams.set("error", message);
    return NextResponse.redirect(url, { status: 303 });
  }

  const formData = await request.formData();
  const file = formData.get("file");
  const dayId = formData.get("day_id");
  const activityId = formData.get("activity_id");

  if (!(file instanceof File) || file.size === 0) {
    return redirectWithError("Choose a file to upload.");
  }
  if (file.size > MAX_SIZE_BYTES) {
    return redirectWithError("File is too large (max 15MB).");
  }

  const supabase = await createClient();
  const storagePath = `${membership.orgId}/${exchangeId}/${randomUUID()}-${file.name}`;

  const { error: uploadError } = await supabase.storage
    .from("exchange-files")
    .upload(storagePath, file, { contentType: file.type || undefined });

  if (uploadError) {
    console.error("[files/upload] storage error:", uploadError);
    return redirectWithError("Upload failed. Try again.");
  }

  const { error: dbError } = await supabase.from("files").insert({
    org_id: membership.orgId,
    exchange_id: exchangeId,
    day_id: typeof dayId === "string" && dayId ? dayId : null,
    activity_id: typeof activityId === "string" && activityId ? activityId : null,
    storage_path: storagePath,
    file_name: file.name,
    mime_type: file.type || null,
    size_bytes: file.size,
    uploaded_by: user.id,
  });

  if (dbError) {
    console.error("[files/upload] db error:", dbError);
    await supabase.storage.from("exchange-files").remove([storagePath]);
    return redirectWithError("Upload failed. Try again.");
  }

  return NextResponse.redirect(new URL(`/exchanges/${exchangeId}/files`, request.url), {
    status: 303,
  });
}
