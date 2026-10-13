import Link from "next/link";
import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { fetchToolInstances } from "@/lib/tools/fetch-instances";
import { NewInstanceForm } from "@/components/tools/new-instance-form";
import { InstanceList } from "@/components/tools/instance-list";

export default async function MusicQuizListPage() {
  const membership = await requireActiveMembership();
  const supabase = await createClient();
  const { instances, exchangeList, exchangeNameById } = await fetchToolInstances(
    supabase,
    membership.orgId,
    "music_quiz",
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-3">
        <Link href="/tools" className="el-btn-outline" style={{ padding: ".4rem .85rem", fontSize: ".8rem" }}>
          ← Templates & Tools
        </Link>
        <h1 className="text-lg font-bold">Music &amp; Movie Quiz</h1>
      </div>
      <NewInstanceForm toolType="music_quiz" exchanges={exchangeList} placeholder="e.g. Evening quiz" />
      <InstanceList toolType="music_quiz" routeSegment="music-quiz" instances={instances} exchangeNameById={exchangeNameById} />
    </div>
  );
}
