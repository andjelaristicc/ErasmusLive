import { notFound } from "next/navigation";
import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { ExchangeTabs } from "@/components/exchanges/exchange-tabs";
import { BackButton } from "@/components/ui/back-button";

const STATUS_COLOR: Record<string, string> = {
  draft: "var(--text3)",
  active: "var(--accent3)",
  completed: "var(--accent2)",
  archived: "var(--text3)",
};

export default async function ExchangeLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ exchangeId: string }>;
}) {
  const { exchangeId } = await params;
  await requireActiveMembership();
  const supabase = await createClient();

  const { data: exchange } = await supabase
    .from("exchanges")
    .select("id, name, location, country, start_date, end_date, status")
    .eq("id", exchangeId)
    .maybeSingle();

  if (!exchange) notFound();

  const place = [exchange.location, exchange.country].filter(Boolean).join(", ");

  return (
    <div className="flex flex-col gap-4">
      <BackButton label="Exchanges" />

      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-lg font-bold">{exchange.name}</h1>
          <span
            className="text-xs font-semibold capitalize"
            style={{ color: STATUS_COLOR[exchange.status] }}
          >
            {exchange.status}
          </span>
        </div>
        <div className="el-muted flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
          {place && <span>{place}</span>}
          <span>
            {exchange.start_date} – {exchange.end_date}
          </span>
        </div>
      </div>

      <ExchangeTabs exchangeId={exchangeId} />

      {children}
    </div>
  );
}
