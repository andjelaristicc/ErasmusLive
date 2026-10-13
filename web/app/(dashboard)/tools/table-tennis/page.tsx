import Link from "next/link";
import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { fetchToolInstances } from "@/lib/tools/fetch-instances";
import { NewInstanceForm } from "@/components/tools/new-instance-form";
import { InstanceList } from "@/components/tools/instance-list";

export default async function TableTennisListPage() {
  const membership = await requireActiveMembership();
  const supabase = await createClient();
  const { instances, exchangeList, exchangeNameById } = await fetchToolInstances(
    supabase,
    membership.orgId,
    "table_tennis",
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-3">
        <Link href="/tools" className="el-btn-outline" style={{ padding: ".4rem .85rem", fontSize: ".8rem" }}>
          ← Templates & Tools
        </Link>
        <h1 className="text-lg font-bold">Table Tennis Tournament</h1>
      </div>
      <NewInstanceForm toolType="table_tennis" exchanges={exchangeList} placeholder="e.g. Day 3 tournament" />
      <InstanceList toolType="table_tennis" routeSegment="table-tennis" instances={instances} exchangeNameById={exchangeNameById} />
    </div>
  );
}
