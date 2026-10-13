"use server";

import { revalidatePath } from "next/cache";
import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { RoomSchema, type FormState } from "@/lib/validation";

const CANVAS_COLS = 5;
const SLOT_W = 180;
const SLOT_H = 130;

export async function createRoom(
  exchangeId: string,
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  const membership = await requireActiveMembership();

  const validated = RoomSchema.safeParse({
    name: formData.get("name"),
    floor_label: formData.get("floor_label") || undefined,
    capacity: formData.get("capacity") || undefined,
    notes: formData.get("notes") || undefined,
  });
  if (!validated.success) {
    return { errors: validated.error.flatten().fieldErrors as Record<string, string[]> };
  }

  const floorLabel = validated.data.floor_label?.trim() || "Main floor";
  const supabase = await createClient();

  // Auto-offset new rooms into a loose grid on their floor so they don't all
  // land stacked at (0,0) — the user repositions from there on the canvas.
  const { count } = await supabase
    .from("rooms")
    .select("id", { count: "exact", head: true })
    .eq("exchange_id", exchangeId)
    .eq("floor_label", floorLabel);
  const slot = count ?? 0;

  const { error } = await supabase.from("rooms").insert({
    name: validated.data.name,
    capacity: validated.data.capacity ? Number(validated.data.capacity) : null,
    notes: validated.data.notes,
    org_id: membership.orgId,
    exchange_id: exchangeId,
    floor_label: floorLabel,
    pos_x: (slot % CANVAS_COLS) * SLOT_W + 20,
    pos_y: Math.floor(slot / CANVAS_COLS) * SLOT_H + 20,
  });

  if (error) {
    console.error("[createRoom]", error);
    return { message: "Could not create room. Try again." };
  }

  revalidatePath(`/exchanges/${exchangeId}/rooms`);
  return { ok: true };
}

/**
 * Bulk room creation for a fresh exchange: "I need 8 rooms of 4" instead of
 * adding them one at a time. Auto-positions them in a grid on the canvas
 * (same slot math as createRoom) and, if roomsPerFloor is set, splits them
 * across "Floor 1", "Floor 2", ... — letting a big exchange spread rooms
 * across what will print as separate floor-plan pages.
 */
export async function generateRooms(
  exchangeId: string,
  input: { count: number; capacity?: number; roomsPerFloor?: number },
): Promise<{ error?: string }> {
  const membership = await requireActiveMembership();

  const count = Math.round(input.count);
  if (!Number.isFinite(count) || count < 1 || count > 60) {
    return { error: "Number of rooms must be between 1 and 60." };
  }
  const capacity = input.capacity && input.capacity > 0 ? Math.round(input.capacity) : null;
  const perFloor =
    input.roomsPerFloor && input.roomsPerFloor > 0 ? Math.round(input.roomsPerFloor) : count;

  const supabase = await createClient();
  const { count: existingCount } = await supabase
    .from("rooms")
    .select("id", { count: "exact", head: true })
    .eq("exchange_id", exchangeId);
  const startIndex = (existingCount ?? 0) + 1;

  const rows = Array.from({ length: count }, (_, i) => {
    const floorIdx = Math.floor(i / perFloor);
    const slotInFloor = i % perFloor;
    return {
      org_id: membership.orgId,
      exchange_id: exchangeId,
      name: `Room ${startIndex + i}`,
      capacity,
      floor_label: input.roomsPerFloor ? `Floor ${floorIdx + 1}` : "Main floor",
      pos_x: (slotInFloor % CANVAS_COLS) * SLOT_W + 20,
      pos_y: Math.floor(slotInFloor / CANVAS_COLS) * SLOT_H + 20,
    };
  });

  const { error } = await supabase.from("rooms").insert(rows);
  if (error) {
    console.error("[generateRooms]", error);
    return { error: "Could not generate rooms." };
  }

  revalidatePath(`/exchanges/${exchangeId}/rooms`);
  return {};
}

/**
 * Fills ROOM-LESS participants into rooms with free capacity, grouping by
 * country so people from the same country land in the same room(s) as much
 * as capacity allows — the tedious default pass the user then hand-tweaks
 * via drag and drop. Never touches an existing assignment, so re-running it
 * (e.g. after adding more participants) only ever fills in the gaps.
 */
export async function autoAssignByCountry(exchangeId: string): Promise<{ error?: string; assignedCount?: number }> {
  const membership = await requireActiveMembership();
  const supabase = await createClient();

  const [{ data: rooms }, { data: participants }, { data: assignments }] = await Promise.all([
    supabase
      .from("rooms")
      .select("id, capacity")
      .eq("exchange_id", exchangeId)
      .order("sort_order", { ascending: true }),
    supabase.from("participants").select("id, country").eq("exchange_id", exchangeId),
    supabase.from("room_assignments").select("participant_id, room_id").eq("exchange_id", exchangeId),
  ]);

  if (!rooms?.length || !participants?.length) {
    return { error: "Add rooms and participants first." };
  }

  const assignedIds = new Set((assignments ?? []).map((a) => a.participant_id));
  const unassigned = participants.filter((p) => !assignedIds.has(p.id));
  if (!unassigned.length) {
    return { error: "Everyone is already assigned to a room." };
  }

  const occupancy: Record<string, number> = {};
  for (const a of assignments ?? []) occupancy[a.room_id] = (occupancy[a.room_id] ?? 0) + 1;

  // Biggest country group first, so a big group gets first claim on whole
  // rooms rather than being scattered by whichever room happens to have one
  // free seat left over from a smaller group.
  const byCountry = new Map<string, typeof unassigned>();
  for (const p of unassigned) {
    const key = p.country?.trim() || "—";
    if (!byCountry.has(key)) byCountry.set(key, []);
    byCountry.get(key)!.push(p);
  }
  const groups = Array.from(byCountry.values()).sort((a, b) => b.length - a.length);

  const roomQueue = rooms.map((r) => ({
    id: r.id,
    remaining: r.capacity && r.capacity > 0 ? r.capacity - (occupancy[r.id] ?? 0) : Infinity,
  }));
  let roomIdx = 0;
  function nextRoomWithSpace() {
    while (roomIdx < roomQueue.length && roomQueue[roomIdx].remaining <= 0) roomIdx++;
    return roomIdx < roomQueue.length ? roomQueue[roomIdx] : null;
  }

  const newAssignments: { org_id: string; exchange_id: string; room_id: string; participant_id: string }[] = [];
  for (const people of groups) {
    for (const p of people) {
      const room = nextRoomWithSpace();
      if (!room) break;
      newAssignments.push({ org_id: membership.orgId, exchange_id: exchangeId, room_id: room.id, participant_id: p.id });
      room.remaining -= 1;
    }
  }

  if (!newAssignments.length) {
    return { error: "No room capacity left to assign anyone." };
  }

  const { error } = await supabase
    .from("room_assignments")
    .upsert(newAssignments, { onConflict: "participant_id" });

  if (error) {
    console.error("[autoAssignByCountry]", error);
    return { error: "Could not auto-assign participants." };
  }

  revalidatePath(`/exchanges/${exchangeId}/rooms`);
  return { assignedCount: newAssignments.length };
}

export async function updateRoomLayout(
  roomId: string,
  exchangeId: string,
  layout: { pos_x: number; pos_y: number; width: number; height: number },
) {
  await requireActiveMembership();
  const supabase = await createClient();
  const { error } = await supabase
    .from("rooms")
    .update({
      pos_x: Math.round(layout.pos_x),
      pos_y: Math.round(layout.pos_y),
      width: Math.round(layout.width),
      height: Math.round(layout.height),
    })
    .eq("id", roomId);

  if (error) console.error("[updateRoomLayout]", error);
  revalidatePath(`/exchanges/${exchangeId}/rooms`);
  return { error: error ? "Could not save room position." : undefined };
}

export async function deleteRoom(roomId: string, exchangeId: string) {
  await requireActiveMembership();
  const supabase = await createClient();
  await supabase.from("rooms").delete().eq("id", roomId);
  revalidatePath(`/exchanges/${exchangeId}/rooms`);
}

export async function assignParticipantToRoom(
  exchangeId: string,
  participantId: string,
  roomId: string,
) {
  const membership = await requireActiveMembership();
  const supabase = await createClient();

  const { error } = await supabase
    .from("room_assignments")
    .upsert(
      { org_id: membership.orgId, exchange_id: exchangeId, room_id: roomId, participant_id: participantId },
      { onConflict: "participant_id" },
    );

  if (error) console.error("[assignParticipantToRoom]", error);

  revalidatePath(`/exchanges/${exchangeId}/rooms`);
}

export async function unassignParticipant(exchangeId: string, participantId: string) {
  await requireActiveMembership();
  const supabase = await createClient();
  await supabase.from("room_assignments").delete().eq("participant_id", participantId);
  revalidatePath(`/exchanges/${exchangeId}/rooms`);
}
