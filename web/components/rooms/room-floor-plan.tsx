"use client";

import { useState } from "react";
import { updateRoomLayout } from "@/lib/actions/rooms";

export const CANVAS_WIDTH = 1000;
export const CANVAS_HEIGHT = 620;
const MIN_W = 90;
const MIN_H = 70;

export type FloorRoom = {
  id: string;
  name: string;
  capacity: number | null;
  floor_label: string;
  pos_x: number;
  pos_y: number;
  width: number;
  height: number;
};

type Layout = { pos_x: number; pos_y: number; width: number; height: number };

function clampLayout(l: Layout): Layout {
  const width = Math.max(MIN_W, Math.min(CANVAS_WIDTH, l.width));
  const height = Math.max(MIN_H, Math.min(CANVAS_HEIGHT, l.height));
  const pos_x = Math.max(0, Math.min(CANVAS_WIDTH - width, l.pos_x));
  const pos_y = Math.max(0, Math.min(CANVAS_HEIGHT - height, l.pos_y));
  return { pos_x, pos_y, width, height };
}

function RoomBox({
  room,
  layout,
  occupantCount,
  onDragLayout,
  onCommit,
}: {
  room: FloorRoom;
  layout: Layout;
  occupantCount: number;
  onDragLayout: (next: Layout) => void;
  onCommit: (next: Layout) => void;
}) {
  const overCapacity = typeof room.capacity === "number" && room.capacity > 0 && occupantCount > room.capacity;

  function startMove(e: React.PointerEvent) {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startY = e.clientY;
    const origin = layout;

    function onMove(ev: PointerEvent) {
      onDragLayout(
        clampLayout({
          ...origin,
          pos_x: origin.pos_x + (ev.clientX - startX),
          pos_y: origin.pos_y + (ev.clientY - startY),
        }),
      );
    }
    function onUp(ev: PointerEvent) {
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerup", onUp);
      onCommit(
        clampLayout({
          ...origin,
          pos_x: origin.pos_x + (ev.clientX - startX),
          pos_y: origin.pos_y + (ev.clientY - startY),
        }),
      );
    }
    document.addEventListener("pointermove", onMove);
    document.addEventListener("pointerup", onUp);
  }

  function startResize(e: React.PointerEvent) {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startY = e.clientY;
    const origin = layout;

    function onMove(ev: PointerEvent) {
      onDragLayout(
        clampLayout({
          ...origin,
          width: origin.width + (ev.clientX - startX),
          height: origin.height + (ev.clientY - startY),
        }),
      );
    }
    function onUp(ev: PointerEvent) {
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerup", onUp);
      onCommit(
        clampLayout({
          ...origin,
          width: origin.width + (ev.clientX - startX),
          height: origin.height + (ev.clientY - startY),
        }),
      );
    }
    document.addEventListener("pointermove", onMove);
    document.addEventListener("pointerup", onUp);
  }

  return (
    <div
      onPointerDown={startMove}
      className="absolute flex select-none flex-col gap-0.5 rounded-[var(--radius2)] p-2"
      style={{
        left: layout.pos_x,
        top: layout.pos_y,
        width: layout.width,
        height: layout.height,
        background: "rgba(124,108,255,.1)",
        border: `1.5px solid ${overCapacity ? "var(--accent5)" : "var(--accent)"}`,
        cursor: "grab",
        touchAction: "none",
      }}
    >
      <p className="truncate text-sm font-semibold">{room.name}</p>
      {typeof room.capacity === "number" && room.capacity > 0 && (
        <p className="text-xs" style={{ color: overCapacity ? "var(--accent5)" : "var(--text3)" }}>
          {occupantCount}/{room.capacity}
        </p>
      )}
      <div
        onPointerDown={startResize}
        className="absolute"
        style={{
          right: 0,
          bottom: 0,
          width: 14,
          height: 14,
          cursor: "nwse-resize",
          borderTop: "1px solid var(--border2)",
          borderLeft: "1px solid var(--border2)",
          borderTopLeftRadius: 4,
          touchAction: "none",
        }}
      />
    </div>
  );
}

export function RoomFloorPlan({
  exchangeId,
  rooms,
  occupantCounts,
}: {
  exchangeId: string;
  rooms: FloorRoom[];
  occupantCounts: Record<string, number>;
}) {
  const floors = Array.from(new Set(rooms.map((r) => r.floor_label))).sort();
  const [activeFloor, setActiveFloor] = useState(floors[0] ?? "Main floor");
  const [layouts, setLayouts] = useState<Record<string, Layout>>(() =>
    Object.fromEntries(rooms.map((r) => [r.id, { pos_x: r.pos_x, pos_y: r.pos_y, width: r.width, height: r.height }])),
  );

  function handleDragLayout(roomId: string, next: Layout) {
    setLayouts((prev) => ({ ...prev, [roomId]: next }));
  }

  function handleCommit(roomId: string, next: Layout) {
    setLayouts((prev) => ({ ...prev, [roomId]: next }));
    updateRoomLayout(roomId, exchangeId, next);
  }

  const roomsOnFloor = rooms.filter((r) => r.floor_label === activeFloor);

  if (rooms.length === 0) {
    return <p className="el-muted">No rooms yet. Add one above to start laying out the floor plan.</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      {floors.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {floors.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setActiveFloor(f)}
              className={f === activeFloor ? "el-btn" : "el-btn-outline"}
              style={{ padding: ".4rem .85rem", fontSize: ".8rem" }}
            >
              {f}
            </button>
          ))}
        </div>
      )}

      <p className="el-muted text-xs">Drag a room to reposition it · drag its bottom-right corner to resize</p>

      <div className="overflow-x-auto rounded-[var(--radius2)]" style={{ border: "1px solid var(--border)" }}>
        <div
          className="relative"
          style={{
            width: CANVAS_WIDTH,
            height: CANVAS_HEIGHT,
            background:
              "repeating-linear-gradient(0deg, rgba(255,255,255,.03) 0 1px, transparent 1px 40px), repeating-linear-gradient(90deg, rgba(255,255,255,.03) 0 1px, transparent 1px 40px)",
          }}
        >
          {roomsOnFloor.map((room) => (
            <RoomBox
              key={room.id}
              room={room}
              layout={layouts[room.id]}
              occupantCount={occupantCounts[room.id] ?? 0}
              onDragLayout={(next) => handleDragLayout(room.id, next)}
              onCommit={(next) => handleCommit(room.id, next)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
