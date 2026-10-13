import { notFound } from "next/navigation";
import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { TableTennis } from "@/components/tools/table-tennis";

export default async function TableTennisInstancePage({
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
    .eq("tool_type", "table_tennis")
    .maybeSingle();

  if (!instance) notFound();

  return (
    <TableTennis
      instanceId={instance.id}
      title={instance.title}
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      initialData={(instance.data as any) ?? {}}
    />
  );
}
