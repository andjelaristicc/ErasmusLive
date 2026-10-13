import Link from "next/link";
import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { RoomForm } from "@/components/rooms/room-form";
import { RoomBoard } from "@/components/rooms/room-board";
import { RoomFloorPlan } from "@/components/rooms/room-floor-plan";
import { RoomsTabs } from "@/components/rooms/rooms-tabs";
import { GenerateRoomsForm } from "@/components/rooms/generate-rooms-form";
import { AutoAssignButton } from "@/components/rooms/auto-assign-button";

export default async function RoomsPage({
  params,
  searchParams,
}: {
  params: Promise<{ exchangeId: string }>;
  searchParams: Promise<{ view?: string }>;
}) {
  const { exchangeId } = await params;
  const { view } = await searchParams;
  await requireActiveMembership();
  const supabase = await createClient();

  const [{ data: rooms }, { data: participants }, { data: assignments }] = await Promise.all([
    supabase
      .from("rooms")
      .select("id, name, capacity, floor_label, pos_x, pos_y, width, height")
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

  const initialAssignments = Object.fromEntries(
    (assignments ?? []).map((a) => [a.participant_id, a.room_id]),
  );
  const occupantCounts: Record<string, number> = {};
  for (const a of assignments ?? []) {
    occupantCounts[a.room_id] = (occupantCounts[a.room_id] ?? 0) + 1;
  }
  const floors = Array.from(new Set((rooms ?? []).map((r) => r.floor_label))).sort();
  const activeView = view === "layout" ? "layout" : "assignments";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">Add room</h2>
        <div className="flex gap-2">
          <Link href={`/print/exchanges/${exchangeId}/rooms`} target="_blank" className="el-btn-outline">
            Print room sheet
          </Link>
          <Link href={`/print/exchanges/${exchangeId}/floorplan`} target="_blank" className="el-btn-outline">
            Print floor plan
          </Link>
        </div>
      </div>
      {!rooms?.length && <GenerateRoomsForm exchangeId={exchangeId} />}
      <RoomForm exchangeId={exchangeId} floors={floors} />

      {!rooms?.length ? (
        <p className="el-muted">No rooms yet. Use quick setup above to generate a batch, or add one above to start laying out the floor plan.</p>
      ) : (
        <>
          <RoomsTabs exchangeId={exchangeId} active={activeView} />
          {activeView === "layout" ? (
            <RoomFloorPlan
              key={rooms.map((r) => r.id).join(",")}
              exchangeId={exchangeId}
              rooms={rooms}
              occupantCounts={occupantCounts}
            />
          ) : !participants?.length ? (
            <p className="el-muted">Add participants first, then assign them to rooms here.</p>
          ) : (
            <>
              <AutoAssignButton exchangeId={exchangeId} />
              <RoomBoard
                key={`${rooms.map((r) => r.id).join(",")}|${JSON.stringify(initialAssignments)}`}
                exchangeId={exchangeId}
                rooms={rooms}
                participants={participants}
                initialAssignments={initialAssignments}
              />
            </>
          )}
        </>
      )}
    </div>
  );
}
