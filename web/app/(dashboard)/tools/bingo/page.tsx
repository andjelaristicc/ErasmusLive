import Link from "next/link";
import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { fetchToolInstances } from "@/lib/tools/fetch-instances";
import { NewInstanceForm } from "@/components/tools/new-instance-form";
import { InstanceList } from "@/components/tools/instance-list";

export default async function BingoListPage() {
  const membership = await requireActiveMembership();
  const supabase = await createClient();
  const { instances, exchangeList, exchangeNameById } = await fetchToolInstances(
    supabase,
    membership.orgId,
    "bingo",
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-3">
        <Link href="/tools" className="el-btn-outline" style={{ padding: ".4rem .85rem", fontSize: ".8rem" }}>
          ← Templates & Tools
        </Link>
        <h1 className="text-lg font-bold">Social Bingo</h1>
      </div>
      <NewInstanceForm toolType="bingo" exchanges={exchangeList} placeholder="e.g. Evening bingo" />
      <InstanceList toolType="bingo" routeSegment="bingo" instances={instances} exchangeNameById={exchangeNameById} />
    </div>
  );
}
