"use client";

import { useState } from "react";
import {
  DndContext,
  useDraggable,
  useDroppable,
  type DragEndEvent,
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import {
  assignParticipantToRoom,
  unassignParticipant,
  deleteRoom,
} from "@/lib/actions/rooms";

type Room = { id: string; name: string; capacity: number | null };
type Participant = { id: string; full_name: string };

const UNASSIGNED = "unassigned";

function ParticipantCard({ participant }: { participant: Participant }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: participant.id,
  });

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      className="el-card cursor-grab px-3 py-2 text-sm active:cursor-grabbing"
      style={{
        opacity: isDragging ? 0.4 : 1,
        transform: CSS.Translate.toString(transform),
        zIndex: isDragging ? 10 : undefined,
        touchAction: "none",
      }}
    >
      {participant.full_name}
    </div>
  );
}

function Column({
  id,
  title,
  capacity,
  occupants,
  onDelete,
}: {
  id: string;
  title: string;
  capacity?: number | null;
  occupants: Participant[];
  onDelete?: () => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });
  const overCapacity = typeof capacity === "number" && capacity > 0 && occupants.length > capacity;

  return (
    <div
      ref={setNodeRef}
      className="flex w-64 shrink-0 flex-col gap-2 rounded-[var(--radius2)] p-3"
      style={{
        background: isOver ? "var(--card2)" : "var(--card)",
        border: `1px solid ${overCapacity ? "var(--accent5)" : "var(--border)"}`,
      }}
    >
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold">{title}</p>
        <div className="flex items-center gap-2">
          {typeof capacity === "number" && capacity > 0 && (
            <span
              className="text-xs font-semibold"
              style={{ color: overCapacity ? "var(--accent5)" : "var(--text3)" }}
            >
              {occupants.length}/{capacity}
            </span>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              className="text-xs text-[var(--text3)] hover:text-[var(--accent5)]"
              title="Delete room"
            >
              ✕
            </button>
          )}
        </div>
      </div>
      {overCapacity && (
        <p className="el-error">Over capacity by {occupants.length - (capacity ?? 0)}.</p>
      )}
      <div className="flex flex-col gap-2">
        {occupants.map((p) => (
          <ParticipantCard key={p.id} participant={p} />
        ))}
        {occupants.length === 0 && <p className="el-muted text-xs">Drop here</p>}
      </div>
    </div>
  );
}

export function RoomBoard({
  exchangeId,
  rooms,
  participants,
  initialAssignments,
}: {
  exchangeId: string;
  rooms: Room[];
  participants: Participant[];
  initialAssignments: Record<string, string>; // participantId -> roomId
}) {
  const [assignments, setAssignments] = useState(initialAssignments);

  function handleDragEnd(event: DragEndEvent) {
    const participantId = String(event.active.id);
    const targetId = event.over ? String(event.over.id) : null;
    if (!targetId) return;

    const previous = assignments[participantId];
    if ((previous ?? UNASSIGNED) === targetId) return;

    setAssignments((prev) => {
      const next = { ...prev };
      if (targetId === UNASSIGNED) {
        delete next[participantId];
      } else {
        next[participantId] = targetId;
      }
      return next;
    });

    if (targetId === UNASSIGNED) {
      unassignParticipant(exchangeId, participantId);
    } else {
      assignParticipantToRoom(exchangeId, participantId, targetId);
    }
  }

  async function handleDeleteRoom(roomId: string) {
    if (!confirm("Delete this room? Assigned participants will become unassigned.")) return;
    await deleteRoom(roomId, exchangeId);
  }

  const unassignedParticipants = participants.filter((p) => !assignments[p.id]);

  return (
    <DndContext id={`room-board-${exchangeId}`} onDragEnd={handleDragEnd}>
      <div className="flex gap-4 overflow-x-auto pb-4">
        <Column id={UNASSIGNED} title="Unassigned" occupants={unassignedParticipants} />
        {rooms.map((room) => (
          <Column
            key={room.id}
            id={room.id}
            title={room.name}
            capacity={room.capacity}
            occupants={participants.filter((p) => assignments[p.id] === room.id)}
            onDelete={() => handleDeleteRoom(room.id)}
          />
        ))}
      </div>
    </DndContext>
  );
}
