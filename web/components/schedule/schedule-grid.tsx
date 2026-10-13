"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { moveActivity } from "@/lib/actions/schedule";
import {
  DAY_START_HOUR,
  PX_PER_HOUR,
  TOTAL_HOURS,
  GRID_HEIGHT,
  colorForLocation,
  distinctLocations,
  isValidTiming,
  minutesFromDayStart,
  minutesToTime,
  layoutOverlaps,
  type VisualActivity,
} from "@/lib/schedule-visual";
import { ActivityModal, type ModalDay, type ModalStaff, type ModalActivity, type ModalInitial } from "./activity-modal";

const SNAP_MINUTES = 15;
const DEFAULT_DURATION_MINUTES = 60;
// A plain click's mousedown-to-mouseup rarely stays at pixel-perfect zero
// movement (trackpads especially), so treating any movement as a drag made
// every click get misread as a drag, blocking editing entirely. Only count
// it as a real drag once the pointer has actually traveled.
const DRAG_ACTIVATION_PX = 6;

export type GridActivity = VisualActivity & { staff: ModalStaff[] };

function snap(minutes: number) {
  return Math.round(minutes / SNAP_MINUTES) * SNAP_MINUTES;
}

type ModalState = ModalInitial | null;

export function ScheduleGrid({
  exchangeId,
  days,
  activities,
  staff,
  canEdit,
  readOnly = false,
}: {
  exchangeId: string;
  days: ModalDay[];
  activities: GridActivity[];
  staff: ModalStaff[];
  canEdit: boolean;
  /** True on the read-only Overview preview: nothing is clickable there at all. */
  readOnly?: boolean;
}) {
  const router = useRouter();
  const [modalState, setModalState] = useState<ModalState>(null);
  const [modalNonce, setModalNonce] = useState(0);
  function openModal(state: ModalState) {
    if (readOnly) return;
    setModalState(state);
    setModalNonce((n) => n + 1);
  }
  const [dragError, setDragError] = useState<string | null>(null);
  const [hover, setHover] = useState<{ dayId: string; startMinutes: number } | null>(null);
  const [drag, setDrag] = useState<{
    activityId: string;
    dayId: string;
    startMinutes: number;
    durationMinutes: number;
  } | null>(null);
  const dragRef = useRef<{
    activity: GridActivity;
    grabOffsetMinutes: number;
    columnRects: { dayId: string; rect: DOMRect }[];
    durationMinutes: number;
    pendingEvent: MouseEvent | null;
    rafScheduled: boolean;
    startClientX: number;
    startClientY: number;
    hasActivated: boolean;
    current: { dayId: string; startMinutes: number };
  } | null>(null);
  const didDragRef = useRef(false);
  const columnElsRef = useRef<Record<string, HTMLDivElement | null>>({});

  const editingActivity =
    modalState?.mode === "edit"
      ? (() => {
          const a = activities.find((act) => act.id === modalState.activity.id);
          return a ? toModalActivity(a) : null;
        })()
      : null;

  const locations = distinctLocations(activities);
  const colorFor = (location: string | null) => colorForLocation(locations, location);

  function toModalActivity(a: GridActivity): ModalActivity {
    return {
      id: a.id,
      dayId: a.dayId,
      title: a.title,
      description: a.description,
      location: a.location,
      startTime: a.startTime,
      endTime: a.endTime,
      staff: a.staff,
    };
  }

  function startDrag(e: React.MouseEvent, activity: GridActivity) {
    if (!canEdit || e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();

    const durationMinutes = activity.endTime
      ? minutesFromDayStart(activity.endTime) - minutesFromDayStart(activity.startTime)
      : DEFAULT_DURATION_MINUTES;
    const columnEl = columnElsRef.current[activity.dayId];
    const rect = columnEl?.getBoundingClientRect();
    const grabOffsetMinutes = rect
      ? ((e.clientY - rect.top) / PX_PER_HOUR) * 60 - minutesFromDayStart(activity.startTime)
      : 0;

    dragRef.current = {
      activity,
      grabOffsetMinutes,
      durationMinutes,
      // Measured once, up front — re-measuring on every mousemove forces a
      // synchronous layout reflow on each event and is what makes dragging
      // feel laggy. Columns don't move during a drag, so one measurement is
      // enough for the whole gesture.
      columnRects: Object.entries(columnElsRef.current)
        .filter(([, el]) => el)
        .map(([dayId, el]) => ({ dayId, rect: (el as HTMLDivElement).getBoundingClientRect() })),
      current: { dayId: activity.dayId, startMinutes: minutesFromDayStart(activity.startTime) },
      pendingEvent: null,
      rafScheduled: false,
      startClientX: e.clientX,
      startClientY: e.clientY,
      hasActivated: false,
    };
    didDragRef.current = false;
    setDragError(null);
    setHover(null);

    function applyMove() {
      const ctx = dragRef.current;
      if (!ctx || !ctx.pendingEvent) return;
      const ev = ctx.pendingEvent;
      ctx.pendingEvent = null;
      ctx.rafScheduled = false;

      if (!ctx.hasActivated) {
        const dx = ev.clientX - ctx.startClientX;
        const dy = ev.clientY - ctx.startClientY;
        if (Math.hypot(dx, dy) < DRAG_ACTIVATION_PX) return; // still just a click
        ctx.hasActivated = true;
        didDragRef.current = true;
      }

      let targetDayId: string | undefined;
      let targetRect: DOMRect | undefined;
      for (const { dayId, rect: r } of ctx.columnRects) {
        if (ev.clientX >= r.left && ev.clientX <= r.right) {
          targetDayId = dayId;
          targetRect = r;
          break;
        }
      }
      if (!targetDayId || !targetRect) return;
      const rawMinutes = ((ev.clientY - targetRect.top) / PX_PER_HOUR) * 60 - ctx.grabOffsetMinutes;
      const maxStart = TOTAL_HOURS * 60 - ctx.durationMinutes;
      const snapped = snap(Math.max(0, Math.min(maxStart, rawMinutes)));

      ctx.current = { dayId: targetDayId, startMinutes: snapped };
      setDrag({ activityId: ctx.activity.id, dayId: targetDayId, startMinutes: snapped, durationMinutes: ctx.durationMinutes });
    }

    // Mousemove can fire far faster than the screen can repaint. Batch every
    // event that arrives within a frame into a single state update via
    // requestAnimationFrame instead of re-rendering per pixel moved.
    function onMove(ev: MouseEvent) {
      const ctx = dragRef.current;
      if (!ctx) return;
      ctx.pendingEvent = ev;
      if (!ctx.rafScheduled) {
        ctx.rafScheduled = true;
        requestAnimationFrame(applyMove);
      }
    }

    async function onUp() {
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseup", onUp);
      const ctx = dragRef.current;
      dragRef.current = null;
      setDrag(null);
      // Never actually crossed the drag threshold — it was just a click, so
      // leave it to the block's onClick handler to open the editor.
      if (!ctx || !ctx.hasActivated) return;

      const newStartAbs = DAY_START_HOUR * 60 + ctx.current.startMinutes;
      const newEndAbs = newStartAbs + ctx.durationMinutes;

      const result = await moveActivity(ctx.activity.id, exchangeId, {
        dayId: ctx.current.dayId,
        start_time: minutesToTime(newStartAbs),
        end_time: minutesToTime(newEndAbs),
      });
      if (result.error) {
        setDragError(result.error);
      } else {
        router.refresh();
      }
    }

    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
  }

  // ModalInitial.startMinutes is absolute minutes-since-midnight (the modal
  // converts it straight to an "HH:MM" <input type="time"> value) — distinct
  // from the grid-relative minutes (0 = DAY_START_HOUR) used everywhere else
  // in this component purely for positioning blocks on the grid.
  function openCreateModal(dayId: string, absoluteMinutesSinceMidnight: number) {
    openModal({ mode: "create", dayId, startMinutes: snap(absoluteMinutesSinceMidnight) });
  }

  function handleColumnClick(e: React.MouseEvent<HTMLDivElement>, dayId: string) {
    if (!canEdit) return;
    if (e.target !== e.currentTarget) return; // ignore clicks bubbling from a block
    const rect = e.currentTarget.getBoundingClientRect();
    const gridRelativeMinutes = snap(((e.clientY - rect.top) / PX_PER_HOUR) * 60);
    openCreateModal(dayId, DAY_START_HOUR * 60 + gridRelativeMinutes);
  }

  function handleColumnHover(e: React.MouseEvent<HTMLDivElement>, dayId: string) {
    if (!canEdit || drag) return;
    if (e.target !== e.currentTarget) {
      setHover(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const minutes = snap(((e.clientY - rect.top) / PX_PER_HOUR) * 60);
    setHover({ dayId, startMinutes: minutes });
  }

  const hourLabels = Array.from({ length: TOTAL_HOURS + 1 }, (_, i) => DAY_START_HOUR + i);

  return (
    <div className="flex flex-col gap-3">
      {canEdit && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="el-muted text-xs">Click an empty slot to add an activity · drag a block to reschedule it</p>
        </div>
      )}

      {dragError && (
        <div
          className="flex items-center justify-between rounded-[var(--radius)] px-4 py-2.5 text-sm"
          style={{ background: "rgba(248,113,113,.12)", color: "var(--accent5)" }}
        >
          {dragError}
          <button onClick={() => setDragError(null)} className="font-medium">
            Dismiss
          </button>
        </div>
      )}

      <div className="el-card overflow-x-auto">
        <div className="flex" style={{ width: "100%" }}>
          <div className="shrink-0" style={{ width: 44, borderRight: "1px solid var(--border)" }}>
            <div style={{ height: 40 }} />
            {hourLabels.map((hour) => (
              <div key={hour} style={{ height: PX_PER_HOUR }} className="relative text-right text-xs el-muted">
                <span className="absolute -top-2 right-1.5">
                  {hour % 12 === 0 ? 12 : hour % 12}
                  {hour < 12 ? "am" : "pm"}
                </span>
              </div>
            ))}
          </div>

          {days.map((day) => {
            const dayActivities = activities.filter(
              (a) => isValidTiming(a) && a.dayId === day.id && drag?.activityId !== a.id,
            );
            const laidOut = layoutOverlaps(dayActivities);
            const showHover = hover?.dayId === day.id;
            const isDraggingHere = drag?.dayId === day.id;
            const draggedActivity = isDraggingHere ? activities.find((a) => a.id === drag!.activityId) : null;

            return (
              <div
                key={day.id}
                className="flex flex-1 flex-col"
                style={{ minWidth: 110, borderRight: "1px solid var(--border)" }}
              >
                <div
                  className="flex h-10 shrink-0 flex-col items-center justify-center"
                  style={{ borderBottom: "1px solid var(--border)", background: "var(--bg2)" }}
                >
                  <span className="text-xs font-medium el-muted">
                    {day.label ?? `Day ${day.day_number}`}
                  </span>
                  <span className="text-xs font-semibold">
                    {new Date(`${day.date}T00:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                  </span>
                </div>
                <div
                  ref={(el) => {
                    columnElsRef.current[day.id] = el;
                  }}
                  data-testid="day-column"
                  className="relative"
                  style={{ height: GRID_HEIGHT, cursor: canEdit ? "pointer" : "default" }}
                  onClick={(e) => handleColumnClick(e, day.id)}
                  onMouseMove={(e) => handleColumnHover(e, day.id)}
                  onMouseLeave={() => setHover(null)}
                >
                  {hourLabels.slice(0, -1).map((hour) => (
                    <div
                      key={hour}
                      className="pointer-events-none absolute inset-x-0"
                      style={{ top: (hour - DAY_START_HOUR) * PX_PER_HOUR, borderTop: "1px solid var(--border)", opacity: 0.6 }}
                    />
                  ))}

                  {showHover && (
                    <div
                      className="pointer-events-none absolute inset-x-1 flex items-center justify-center gap-1 rounded-[var(--radius)] text-xs font-medium"
                      style={{
                        top: hover!.startMinutes * (PX_PER_HOUR / 60),
                        height: DEFAULT_DURATION_MINUTES * (PX_PER_HOUR / 60),
                        border: "2px dashed var(--accent2)",
                        background: "rgba(124,111,247,.12)",
                        color: "var(--accent2)",
                      }}
                    >
                      + Add activity
                    </div>
                  )}

                  {laidOut.map(({ activity, col, totalCols }) => {
                    const top = minutesFromDayStart(activity.startTime) * (PX_PER_HOUR / 60);
                    const durationMinutes = activity.endTime
                      ? minutesFromDayStart(activity.endTime) - minutesFromDayStart(activity.startTime)
                      : DEFAULT_DURATION_MINUTES;
                    const lineCount = 2 + (activity.staff.length > 0 ? 1 : 0);
                    const minContentHeight = lineCount * 14 + 8;
                    const height = Math.max(durationMinutes * (PX_PER_HOUR / 60), minContentHeight, 22);
                    const color = colorFor(activity.location);
                    const widthPct = 100 / totalCols;
                    return (
                      <div
                        key={activity.id}
                        onMouseDown={(e) => startDrag(e, activity)}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (didDragRef.current) {
                            didDragRef.current = false;
                            return;
                          }
                          openModal({ mode: "edit", activity: toModalActivity(activity) });
                        }}
                        style={{
                          top,
                          height,
                          left: `calc(${col * widthPct}% + 2px)`,
                          width: `calc(${widthPct}% - 4px)`,
                          borderLeft: `3px solid ${color.bar}`,
                          background: color.chip,
                          color: color.text,
                          cursor: readOnly ? "default" : canEdit ? "grab" : "pointer",
                        }}
                        className="absolute overflow-hidden rounded-[var(--radius)] px-2 py-1 text-left shadow-sm transition-shadow hover:z-10"
                      >
                        <p className="truncate text-xs font-semibold">{activity.title}</p>
                        <p className="truncate text-[11px] opacity-80">
                          {activity.startTime.slice(0, 5)}
                          {activity.endTime ? `–${activity.endTime.slice(0, 5)}` : ""}
                          {activity.location ? ` · ${activity.location}` : ""}
                        </p>
                        {activity.staff.length > 0 && (
                          <p className="truncate text-[11px] opacity-80">
                            {activity.staff.map((s) => s.name).join(", ")}
                          </p>
                        )}
                      </div>
                    );
                  })}

                  {draggedActivity && (
                    <div
                      style={{
                        top: drag!.startMinutes * (PX_PER_HOUR / 60),
                        height: Math.max(drag!.durationMinutes * (PX_PER_HOUR / 60), 22),
                        borderLeft: `3px solid ${colorFor(draggedActivity.location).bar}`,
                        background: colorFor(draggedActivity.location).chip,
                        color: colorFor(draggedActivity.location).text,
                      }}
                      className="pointer-events-none absolute inset-x-1 z-20 overflow-hidden rounded-[var(--radius)] px-2 py-1 text-left opacity-90 shadow-lg"
                    >
                      <p className="truncate text-xs font-semibold">{draggedActivity.title}</p>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {modalState && (modalState.mode === "create" || editingActivity) && (
        <ActivityModal
          key={modalNonce}
          exchangeId={exchangeId}
          days={days}
          staff={staff}
          initial={modalState.mode === "create" ? modalState : { mode: "edit", activity: editingActivity! }}
          onClose={() => setModalState(null)}
          onSaved={() => {
            setModalState(null);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
