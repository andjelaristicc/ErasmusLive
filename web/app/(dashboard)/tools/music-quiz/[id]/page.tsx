import { notFound } from "next/navigation";
import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { MusicQuiz } from "@/components/tools/music-quiz";

export default async function MusicQuizInstancePage({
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
    .eq("tool_type", "music_quiz")
    .maybeSingle();

  if (!instance) notFound();

  return (
    <MusicQuiz
      instanceId={instance.id}
      instanceTitle={instance.title}
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      initialData={(instance.data as any) ?? {}}
    />
  );
}
