import type { SupabaseClient } from "@supabase/supabase-js";
import type { ToolType } from "@/lib/actions/tool-instances";

export async function fetchToolInstances(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: SupabaseClient<any>,
  orgId: string,
  toolType: ToolType,
) {
  const [{ data: instances }, { data: exchanges }] = await Promise.all([
    supabase
      .from("tool_instances")
      .select("id, title, exchange_id, updated_at")
      .eq("org_id", orgId)
      .eq("tool_type", toolType)
      .order("updated_at", { ascending: false }),
    supabase.from("exchanges").select("id, name").eq("org_id", orgId).neq("status", "archived"),
  ]);

  const exchangeNameById = new Map((exchanges ?? []).map((e) => [e.id, e.name]));
  return { instances: instances ?? [], exchangeList: exchanges ?? [], exchangeNameById };
}
