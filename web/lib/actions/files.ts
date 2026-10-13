"use server";

import { revalidatePath } from "next/cache";
import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";

export async function deleteFile(fileId: string, exchangeId: string) {
  await requireActiveMembership();
  const supabase = await createClient();

  const { data: file } = await supabase
    .from("files")
    .select("storage_path")
    .eq("id", fileId)
    .maybeSingle();

  if (file) {
    await supabase.storage.from("exchange-files").remove([file.storage_path]);
  }
  await supabase.from("files").delete().eq("id", fileId);

  revalidatePath(`/exchanges/${exchangeId}/files`);
}
