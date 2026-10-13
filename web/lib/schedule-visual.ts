// Shared visual language for anything that renders the exchange schedule as
// a calendar grid — the interactive editor and the read-only Overview
// preview both import from here, so "what a location's color is" and "how
// overlapping activities lay out" can't drift between the two.

export const DAY_START_HOUR = 7;
export const DAY_END_HOUR = 23;
export const PX_PER_HOUR = 44;
export const TOTAL_HOURS = DAY_END_HOUR - DAY_START_HOUR;
export const GRID_HEIGHT = TOTAL_HOURS * PX_PER_HOUR;

export type VisualDay = { id: string; date: string; day_number: number; label: string | null };

export type VisualActivity = {
  id: string;
  dayId: string;
  title: string;
  description: string | null;
  location: string | null;
  startTime: string; // "HH:MM" or "HH:MM:SS"
  endTime: string | null;
  staff: { orgMemberId: string; name: string }[];
};

// A fixed, deterministic color per distinct location so the same location
// always reads as the same color across the whole week (and on paper) at a
// glance. No location gets a neutral tone rather than a color, since it
// isn't a place.
export const LOCATION_COLORS = [
  { bar: "#f97316", chip: "rgba(249,115,22,.14)", text: "#fdba74" },
  { bar: "#6366f1", chip: "rgba(99,102,241,.14)", text: "#a5b4fc" },
  { bar: "#22d3a1", chip: "rgba(34,211,161,.14)", text: "#6ee7c8" },
  { bar: "#ec4899", chip: "rgba(236,72,153,.14)", text: "#f9a8d4" },
  { bar: "#f59e0b", chip: "rgba(245,158,11,.14)", text: "#fcd34d" },
  { bar: "#14b8a6", chip: "rgba(20,184,166,.14)", text: "#5eead4" },
];
export const NO_LOCATION_COLOR = { bar: "#6a6890", chip: "rgba(106,104,144,.14)", text: "#b0aed0" };

export function colorForLocation(locationsInOrder: string[], location: string | null) {
  if (!location) return NO_LOCATION_COLOR;
  const index = locationsInOrder.indexOf(location);
  return index === -1 ? NO_LOCATION_COLOR : LOCATION_COLORS[index % LOCATION_COLORS.length];
}

/** Stable list of distinct location names across all activities, in first-seen order — used to assign colors consistently. */
export function distinctLocations(activities: { location: string | null }[]): string[] {
  const seen: string[] = [];
  for (const a of activities) {
    if (a.location && !seen.includes(a.location)) seen.push(a.location);
  }
  return seen;
}

export function timeToMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

export function minutesToTime(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function minutesFromDayStart(timeStr: string): number {
  return timeToMinutes(timeStr) - DAY_START_HOUR * 60;
}

export function isValidTiming(a: VisualActivity): boolean {
  return !a.endTime || timeToMinutes(a.endTime) > timeToMinutes(a.startTime);
}

export type LaidOutActivity<T extends VisualActivity = VisualActivity> = {
  activity: T;
  col: number;
  totalCols: number;
};

/**
 * Same-day activities in different locations can happen at the same time.
 * Rather than a separate column per location (which stops reading as a week
 * at a glance past 2-3 locations), overlapping activities share the day
 * column side by side — the standard calendar-app layout.
 */
export function layoutOverlaps<T extends VisualActivity>(items: T[], defaultDurationMinutes = 60): LaidOutActivity<T>[] {
  const sorted = [...items].sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
  const result: LaidOutActivity<T>[] = [];
  let active: { activity: T; col: number; end: number }[] = [];
  let cluster: { activity: T; col: number }[] = [];

  function flush() {
    if (cluster.length === 0) return;
    const totalCols = Math.max(...cluster.map((c) => c.col)) + 1;
    for (const c of cluster) result.push({ ...c, totalCols });
    cluster = [];
  }

  for (const activity of sorted) {
    const start = timeToMinutes(activity.startTime);
    const end = activity.endTime ? timeToMinutes(activity.endTime) : start + defaultDurationMinutes;
    active = active.filter((a) => a.end > start);
    if (active.length === 0) flush();
    const usedCols = new Set(active.map((a) => a.col));
    let col = 0;
    while (usedCols.has(col)) col++;
    active.push({ activity, col, end });
    cluster.push({ activity, col });
  }
  flush();
  return result;
}
