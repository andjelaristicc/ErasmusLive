"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database.types";

export type ToolType = "table_tennis" | "parameter_picker" | "bingo" | "music_quiz" | "nicknames";

const TOOL_ROUTE: Record<ToolType, string> = {
  table_tennis: "table-tennis",
  parameter_picker: "parameter-picker",
  bingo: "bingo",
  music_quiz: "music-quiz",
  nicknames: "nicknames",
};

export async function createToolInstance(toolType: ToolType, exchangeId: string | null, title: string) {
  const membership = await requireActiveMembership();
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("tool_instances")
    .insert({
      org_id: membership.orgId,
      exchange_id: exchangeId,
      tool_type: toolType,
      title: title || "Untitled",
    })
    .select("id")
    .single();

  if (error || !data) {
    console.error("[createToolInstance]", error);
    throw new Error("Could not create.");
  }

  revalidatePath(`/tools/${TOOL_ROUTE[toolType]}`);
  redirect(`/tools/${TOOL_ROUTE[toolType]}/${data.id}`);
}

/** Fire-and-forget autosave — no revalidatePath on purpose, same reasoning as live-session slide autosave (see saveSlides): this fires on every edit while the tool is actively open, and the only reader of this exact route right now is the editor itself, which already has the authoritative local state. */
export async function updateToolInstanceData(id: string, data: unknown, title?: string) {
  await requireActiveMembership();
  const supabase = await createClient();
  const patch: { data: Json; title?: string } = { data: data as Json };
  if (title !== undefined) patch.title = title;
  await supabase.from("tool_instances").update(patch).eq("id", id);
}

export async function deleteToolInstance(id: string, toolType: ToolType) {
  await requireActiveMembership();
  const supabase = await createClient();
  await supabase.from("tool_instances").delete().eq("id", id);
  revalidatePath(`/tools/${TOOL_ROUTE[toolType]}`);
  redirect(`/tools/${TOOL_ROUTE[toolType]}`);
}
