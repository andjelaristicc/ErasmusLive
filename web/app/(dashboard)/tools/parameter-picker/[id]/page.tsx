import { notFound } from "next/navigation";
import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { ParameterPicker } from "@/components/tools/parameter-picker";

export default async function ParameterPickerInstancePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const membership = await requireActiveMembership();
  const supabase = await createClient();

  const { data: instance } = await supabase
    .from("tool_instances")
    .select("id, title, data")
    .eq("id", id)
    .eq("org_id", membership.orgId)
    .eq("tool_type", "parameter_picker")
    .maybeSingle();

  if (!instance) notFound();

  return (
    <ParameterPicker
      instanceId={instance.id}
      title={instance.title}
      initialData={(instance.data as { words?: [string[], string[]]; order?: [number[], number[]] }) ?? {}}
    />
  );
}
