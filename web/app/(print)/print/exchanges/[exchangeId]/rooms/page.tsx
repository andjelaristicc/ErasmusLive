import { notFound } from "next/navigation";
import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { PrintButton } from "@/components/print/print-button";

export default async function PrintRoomsPage({
  params,
}: {
  params: Promise<{ exchangeId: string }>;
}) {
  const { exchangeId } = await params;
  const membership = await requireActiveMembership();
  const supabase = await createClient();

  const [{ data: exchange }, { data: rooms }, { data: participants }, { data: assignments }] =
    await Promise.all([
      supabase
        .from("exchanges")
        .select("name, location, country, start_date, end_date")
        .eq("id", exchangeId)
        .maybeSingle(),
      supabase
        .from("rooms")
        .select("id, name, capacity")
        .eq("exchange_id", exchangeId)
        .order("sort_order", { ascending: true }),
      supabase
        .from("participants")
        .select("id, full_name")
        .eq("exchange_id", exchangeId)
        .order("full_name", { ascending: true }),
      supabase
        .from("room_assignments")
        .select("participant_id, room_id")
        .eq("exchange_id", exchangeId),
    ]);

  if (!exchange) notFound();

  const roomOf = (participantId: string) =>
    assignments?.find((a) => a.participant_id === participantId)?.room_id ?? null;
  const unassigned = (participants ?? []).filter((p) => !roomOf(p.id));

  return (
    <div>
      <div className="no-print mb-6 flex justify-end">
        <PrintButton />
      </div>

      <div className="mb-8 border-b border-black pb-4">
        <p className="text-sm text-gray-500">{membership.orgName}</p>
        <h1 className="text-2xl font-bold">{exchange.name} — Room Assignments</h1>
        <p className="text-sm text-gray-600">
          {[exchange.location, exchange.country].filter(Boolean).join(", ")} ·{" "}
          {exchange.start_date} to {exchange.end_date}
        </p>
      </div>

      <div className="flex flex-col gap-6">
        {(rooms ?? []).map((room) => {
          const occupants = (participants ?? []).filter((p) => roomOf(p.id) === room.id);
          return (
            <div key={room.id} className="break-inside-avoid">
              <h2 className="border-b border-gray-300 pb-1 text-lg font-semibold">
                {room.name}
                {typeof room.capacity === "number" && room.capacity > 0 && (
                  <span className="ml-2 text-sm font-normal text-gray-500">
                    ({occupants.length}/{room.capacity})
                  </span>
                )}
              </h2>
              {occupants.length === 0 ? (
                <p className="mt-1 text-sm text-gray-500">No one assigned.</p>
              ) : (
                <ul className="mt-1 list-disc pl-5 text-sm">
                  {occupants.map((p) => (
                    <li key={p.id}>{p.full_name}</li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}

        {unassigned.length > 0 && (
          <div className="break-inside-avoid">
            <h2 className="border-b border-gray-300 pb-1 text-lg font-semibold">Unassigned</h2>
            <ul className="mt-1 list-disc pl-5 text-sm">
              {unassigned.map((p) => (
                <li key={p.id}>{p.full_name}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
