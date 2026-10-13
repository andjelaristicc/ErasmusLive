import { notFound } from "next/navigation";
import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { updateExchange } from "@/lib/actions/exchanges";
import { ExchangeForm } from "@/components/exchanges/exchange-form";
import { ExchangeStatusSelect } from "@/components/exchanges/exchange-status-select";
import type { ExchangeStatus } from "@/lib/actions/exchanges";

export default async function ExchangeSettingsPage({
  params,
}: {
  params: Promise<{ exchangeId: string }>;
}) {
  const { exchangeId } = await params;
  const membership = await requireActiveMembership();
  const isManager = membership.role === "owner" || membership.role === "admin";
  const supabase = await createClient();

  const { data: exchange } = await supabase
    .from("exchanges")
    .select("id, name, location, country, start_date, end_date, status")
    .eq("id", exchangeId)
    .maybeSingle();

  if (!exchange) notFound();

  return (
    <div className="max-w-xl flex flex-col gap-6">
      {isManager && (
        <div className="el-card p-4">
          <h2 className="mb-1 text-sm font-semibold">Status</h2>
          <p className="el-muted mb-3 text-xs">
            Draft while you&apos;re planning, Active while it&apos;s running, Completed once it&apos;s
            over, Archived to hide it from the active Exchanges list (nothing is deleted).
          </p>
          <ExchangeStatusSelect exchangeId={exchangeId} status={exchange.status as ExchangeStatus} />
        </div>
      )}

      <div>
        <p className="el-muted mb-4 text-xs">
          Changing the dates here does not reshuffle the schedule already built for this exchange —
          review the Schedule tab afterwards if you move the dates.
        </p>

        <ExchangeForm
          action={updateExchange.bind(null, exchange.id)}
          defaultValues={exchange}
          submitLabel="Save changes"
        />
      </div>
    </div>
  );
}
