import { ExchangeForm } from "@/components/exchanges/exchange-form";
import { createExchange } from "@/lib/actions/exchanges";

export default function NewExchangePage() {
  return (
    <div className="max-w-xl">
      <h1 className="mb-6 text-lg font-bold">New exchange</h1>
      <ExchangeForm action={createExchange} submitLabel="Create exchange" />
    </div>
  );
}
