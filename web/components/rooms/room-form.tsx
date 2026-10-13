"use client";

import { useActionState } from "react";
import { createRoom } from "@/lib/actions/rooms";

export function RoomForm({ exchangeId, floors }: { exchangeId: string; floors: string[] }) {
  const [state, formAction, pending] = useActionState(
    createRoom.bind(null, exchangeId),
    undefined,
  );

  return (
    <form action={formAction} className="flex flex-wrap items-end gap-3">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="name" className="el-label">
          Room name
        </label>
        <input id="name" name="name" required className="el-input" placeholder="e.g. Room 12" />
        {state?.errors?.name && <p className="el-error">{state.errors.name[0]}</p>}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="floor_label" className="el-label">
          Floor / building
        </label>
        <input
          id="floor_label"
          name="floor_label"
          list="floor-options"
          className="el-input w-40"
          placeholder="e.g. Main floor"
        />
        <datalist id="floor-options">
          {floors.map((f) => (
            <option key={f} value={f} />
          ))}
        </datalist>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="capacity" className="el-label">
          Capacity
        </label>
        <input
          id="capacity"
          name="capacity"
          type="number"
          min={1}
          className="el-input w-24"
          placeholder="e.g. 4"
        />
        {state?.errors?.capacity && <p className="el-error">{state.errors.capacity[0]}</p>}
      </div>

      <button type="submit" disabled={pending} className="el-btn">
        {pending ? "Adding..." : "Add room"}
      </button>
      {state?.message && <p className="el-error">{state.message}</p>}
    </form>
  );
}
