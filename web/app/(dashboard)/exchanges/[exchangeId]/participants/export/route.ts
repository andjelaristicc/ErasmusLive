import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { toCsv } from "@/lib/utils/csv";

const COLUMNS = [
  { key: "full_name", label: "Full name" },
  { key: "role", label: "Role" },
  { key: "country", label: "Country" },
  { key: "email", label: "Email" },
  { key: "phone", label: "Phone" },
  { key: "arrival_at", label: "Arrival" },
  { key: "departure_at", label: "Departure" },
  { key: "notes", label: "Notes" },
];

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ exchangeId: string }> },
) {
  const { exchangeId } = await params;
  await requireActiveMembership();
  const supabase = await createClient();

  const { data: participants } = await supabase
    .from("participants")
    .select("full_name, role, country, email, phone, arrival_at, departure_at, notes")
    .eq("exchange_id", exchangeId)
    .order("full_name", { ascending: true });

  const csv = toCsv(participants ?? [], COLUMNS);

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="participants-${exchangeId}.csv"`,
    },
  });
}
