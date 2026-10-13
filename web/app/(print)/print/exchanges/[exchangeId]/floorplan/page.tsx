import { notFound } from "next/navigation";
import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { PrintButton } from "@/components/print/print-button";
import { CANVAS_WIDTH, CANVAS_HEIGHT } from "@/components/rooms/room-floor-plan";

const PRINT_SCALE = 680 / CANVAS_WIDTH;

export default async function PrintFloorPlanPage({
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
        .select("id, name, capacity, floor_label, pos_x, pos_y, width, height")
        .eq("exchange_id", exchangeId)
        .order("sort_order", { ascending: true }),
      supabase
        .from("participants")
        .select("id, full_name")
        .eq("exchange_id", exchangeId),
      supabase
        .from("room_assignments")
        .select("participant_id, room_id")
        .eq("exchange_id", exchangeId),
    ]);

  if (!exchange) notFound();

  const namesByRoom: Record<string, string[]> = {};
  for (const a of assignments ?? []) {
    const p = participants?.find((pp) => pp.id === a.participant_id);
    if (!p) continue;
    (namesByRoom[a.room_id] ??= []).push(p.full_name);
  }

  const floors = Array.from(new Set((rooms ?? []).map((r) => r.floor_label))).sort();

  return (
    <div>
      <div className="no-print mb-6 flex justify-end">
        <PrintButton />
      </div>

      <div className="mb-8 border-b border-black pb-4">
        <p className="text-sm text-gray-500">{membership.orgName}</p>
        <h1 className="text-2xl font-bold">{exchange.name} — Floor Plan</h1>
        <p className="text-sm text-gray-600">
          {[exchange.location, exchange.country].filter(Boolean).join(", ")} ·{" "}
          {exchange.start_date} to {exchange.end_date}
        </p>
      </div>

      {floors.map((floor, i) => {
        const floorRooms = (rooms ?? []).filter((r) => r.floor_label === floor);
        return (
          <div key={floor} className="break-inside-avoid" style={{ pageBreakAfter: i < floors.length - 1 ? "always" : "avoid" }}>
            <h2 className="mb-3 text-lg font-semibold">{floor}</h2>
            <div
              style={{
                position: "relative",
                width: CANVAS_WIDTH * PRINT_SCALE,
                height: CANVAS_HEIGHT * PRINT_SCALE,
                border: "1px solid #999",
              }}
            >
              {floorRooms.map((room) => {
                const occupants = namesByRoom[room.id] ?? [];
                const overCapacity = typeof room.capacity === "number" && room.capacity > 0 && occupants.length > room.capacity;
                return (
                  <div
                    key={room.id}
                    style={{
                      position: "absolute",
                      left: room.pos_x * PRINT_SCALE,
                      top: room.pos_y * PRINT_SCALE,
                      width: room.width * PRINT_SCALE,
                      height: room.height * PRINT_SCALE,
                      border: `1.5px solid ${overCapacity ? "#dc2626" : "#111"}`,
                      padding: "4px 6px",
                      overflow: "hidden",
                      fontSize: "10px",
                      lineHeight: 1.3,
                    }}
                  >
                    <p style={{ fontWeight: 700, fontSize: "11px" }}>{room.name}</p>
                    {typeof room.capacity === "number" && room.capacity > 0 && (
                      <p style={{ color: overCapacity ? "#dc2626" : "#555" }}>
                        {occupants.length}/{room.capacity}
                      </p>
                    )}
                    {occupants.map((n) => (
                      <p key={n}>{n}</p>
                    ))}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}

      {floors.length === 0 && <p className="text-sm text-gray-500">No rooms yet.</p>}
    </div>
  );
}
