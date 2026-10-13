import { notFound } from "next/navigation";
import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { Nicknames } from "@/components/tools/nicknames";

export default async function NicknamesInstancePage({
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
    .eq("tool_type", "nicknames")
    .maybeSingle();

  if (!instance) notFound();

  return (
    <Nicknames
      instanceId={instance.id}
      title={instance.title}
      initialData={(instance.data as { names?: string[] }) ?? {}}
    />
  );
}
