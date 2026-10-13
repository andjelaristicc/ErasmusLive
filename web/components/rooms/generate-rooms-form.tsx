"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { generateRooms } from "@/lib/actions/rooms";

export function GenerateRoomsForm({ exchangeId }: { exchangeId: string }) {
  const router = useRouter();
  const [count, setCount] = useState("10");
  const [capacity, setCapacity] = useState("4");
  const [roomsPerFloor, setRoomsPerFloor] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const result = await generateRooms(exchangeId, {
      count: Number(count),
      capacity: capacity ? Number(capacity) : undefined,
      roomsPerFloor: roomsPerFloor ? Number(roomsPerFloor) : undefined,
    });
    setPending(false);
    if (result.error) {
      setError(result.error);
    } else {
      router.refresh();
    }
  }

  return (
    <form onSubmit={handleSubmit} className="el-card flex flex-col gap-3 p-4">
      <div>
        <h2 className="text-sm font-semibold">Quick setup</h2>
        <p className="el-muted text-xs">
          Generate a batch of rooms at once — named and laid out automatically, so you can start from a
          default floor plan instead of adding rooms one by one. Drag to rearrange or split across floors after.
        </p>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1.5">
          <label className="el-label">Number of rooms</label>
          <input
            type="number"
            min={1}
            max={60}
            className="el-input w-24"
            value={count}
            onChange={(e) => setCount(e.target.value)}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="el-label">Capacity each</label>
          <input
            type="number"
            min={1}
            className="el-input w-24"
            value={capacity}
            onChange={(e) => setCapacity(e.target.value)}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="el-label">Rooms per floor (optional)</label>
          <input
            type="number"
            min={1}
            className="el-input w-40"
            placeholder="e.g. 5 — splits across floors"
            value={roomsPerFloor}
            onChange={(e) => setRoomsPerFloor(e.target.value)}
          />
        </div>
        <button type="submit" disabled={pending} className="el-btn">
          {pending ? "Generating..." : "Generate rooms"}
        </button>
      </div>
      {error && <p className="el-error">{error}</p>}
    </form>
  );
}
