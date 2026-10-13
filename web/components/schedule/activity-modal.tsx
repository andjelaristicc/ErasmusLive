"use client";

import { useState } from "react";
import {
  createActivity,
  updateActivity,
  deleteActivity,
  assignStaff,
  unassignStaff,
} from "@/lib/actions/schedule";

export type ModalDay = { id: string; date: string; day_number: number; label: string | null };
export type ModalStaff = { orgMemberId: string; name: string };
export type ModalActivity = {
  id: string;
  dayId: string;
  title: string;
  description: string | null;
  location: string | null;
  startTime: string;
  endTime: string | null;
  staff: ModalStaff[];
};

export type ModalInitial =
  | { mode: "create"; dayId: string; startMinutes: number }
  | { mode: "edit"; activity: ModalActivity };

function dayLabel(d: ModalDay) {
  const dateLabel = new Date(`${d.date}T00:00:00`).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  return d.label ? `${d.label} · ${dateLabel}` : `Day ${d.day_number} · ${dateLabel}`;
}

function minutesToTimeInput(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function ActivityModal({
  exchangeId,
  days,
  staff,
  initial,
  onClose,
  onSaved,
}: {
  exchangeId: string;
  days: ModalDay[];
  staff: ModalStaff[];
  initial: ModalInitial;
  onClose: () => void;
  onSaved: () => void;
}) {
  const editing = initial.mode === "edit" ? initial.activity : null;

  const [dayId, setDayId] = useState(editing?.dayId ?? (initial as { dayId: string }).dayId);
  const [title, setTitle] = useState(editing?.title ?? "");
  const [startTime, setStartTime] = useState(
    editing?.startTime.slice(0, 5) ?? minutesToTimeInput((initial as { startMinutes: number }).startMinutes),
  );
  const [endTime, setEndTime] = useState(() => {
    if (editing?.endTime) return editing.endTime.slice(0, 5);
    if (editing) return "";
    const start = (initial as { startMinutes: number }).startMinutes;
    return minutesToTimeInput(start + 60);
  });
  const [location, setLocation] = useState(editing?.location ?? "");
  const [description, setDescription] = useState(editing?.description ?? "");
  const [assigned, setAssigned] = useState(new Set((editing?.staff ?? []).map((s) => s.orgMemberId)));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [staffWarning, setStaffWarning] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const input = {
      dayId,
      title: title.trim(),
      description: description.trim() || undefined,
      location: location.trim() || undefined,
      start_time: startTime,
      end_time: endTime || undefined,
    };
    const result = editing
      ? await updateActivity(editing.id, exchangeId, input)
      : await createActivity(exchangeId, input);
    setPending(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    onSaved();
  }

  async function handleDelete() {
    if (!editing) return;
    if (!confirm("Delete this activity?")) return;
    setPending(true);
    await deleteActivity(editing.id, exchangeId);
    setPending(false);
    onSaved();
  }

  async function toggleStaff(orgMemberId: string) {
    if (!editing) return;
    setStaffWarning(null);
    if (assigned.has(orgMemberId)) {
      setAssigned((prev) => {
        const next = new Set(prev);
        next.delete(orgMemberId);
        return next;
      });
      await unassignStaff(editing.id, exchangeId, orgMemberId);
    } else {
      setAssigned((prev) => new Set(prev).add(orgMemberId));
      const result = await assignStaff(editing.id, exchangeId, orgMemberId);
      if (result.warning) setStaffWarning(result.warning);
    }
  }

  return (
    <div className="modal-overlay" style={{ zIndex: 300 }} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 480 }}>
        <h2>{editing ? "Edit activity" : "Add activity"}</h2>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <label className="el-label">Title</label>
            <input
              className="el-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Intercultural workshop"
              required
              autoFocus
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="el-label">Day</label>
            <select className="el-input" value={dayId} onChange={(e) => setDayId(e.target.value)}>
              {days.map((d) => (
                <option key={d.id} value={d.id}>
                  {dayLabel(d)}
                </option>
              ))}
            </select>
          </div>

          <div className="flex gap-3">
            <div className="flex flex-1 flex-col gap-1.5">
              <label className="el-label">Start time</label>
              <input
                type="time"
                className="el-input"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                required
              />
            </div>
            <div className="flex flex-1 flex-col gap-1.5">
              <label className="el-label">End time</label>
              <input type="time" className="el-input" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="el-label">Location</label>
            <input
              className="el-input"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. Main hall"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="el-label">Description</label>
            <textarea
              className="el-input"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          {editing && staff.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <label className="el-label">Staff</label>
              <div className="flex flex-wrap gap-1.5">
                {staff.map((s) => {
                  const isAssigned = assigned.has(s.orgMemberId);
                  return (
                    <button
                      key={s.orgMemberId}
                      type="button"
                      onClick={() => toggleStaff(s.orgMemberId)}
                      className="rounded-full px-2.5 py-1 text-xs transition"
                      style={{
                        background: isAssigned ? "var(--accent)" : "var(--bg3)",
                        color: isAssigned ? "#fff" : "var(--text2)",
                        border: `1px solid ${isAssigned ? "var(--accent)" : "var(--border2)"}`,
                      }}
                    >
                      {s.name}
                    </button>
                  );
                })}
              </div>
              {staffWarning && <p className="el-error">{staffWarning}</p>}
            </div>
          )}

          {error && <p className="el-error">{error}</p>}

          <div className="modal-actions">
            {editing && (
              <button
                type="button"
                onClick={handleDelete}
                disabled={pending}
                className="el-btn-outline"
                style={{ color: "var(--accent5)", marginRight: "auto" }}
              >
                Delete
              </button>
            )}
            <button type="button" onClick={onClose} className="el-btn-outline">
              Cancel
            </button>
            <button type="submit" disabled={pending} className="el-btn">
              {pending ? "Saving..." : "Save"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
