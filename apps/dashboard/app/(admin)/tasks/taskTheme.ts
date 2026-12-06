export type TaskCategoryKey = "BUILD" | "DESIGN" | "URGENT" | "LEARNING" | "OPS";

export interface CategoryMeta {
  key: TaskCategoryKey;
  label: string;
  meaning: string;
  cardClass: string;
  dotClass: string;
  cssVar: string;
}

export const TASK_CATEGORIES: Record<TaskCategoryKey, CategoryMeta> = {
  URGENT: {
    key: "URGENT",
    label: "Urgent",
    meaning: "Deadlines, launches & blockers",
    cardClass: "bg-task-urgent text-task-urgent-fg",
    dotClass: "bg-task-urgent",
    cssVar: "var(--task-urgent)",
  },
  BUILD: {
    key: "BUILD",
    label: "Build",
    meaning: "Engineering & client delivery",
    cardClass: "bg-task-build text-task-build-fg",
    dotClass: "bg-task-build",
    cssVar: "var(--task-build)",
  },
  DESIGN: {
    key: "DESIGN",
    label: "Design",
    meaning: "UI/UX, architecture & specs",
    cardClass: "bg-task-design text-task-design-fg",
    dotClass: "bg-task-design",
    cssVar: "var(--task-design)",
  },
  LEARNING: {
    key: "LEARNING",
    label: "Deep Work",
    meaning: "R&D, learning & strategy",
    cardClass: "bg-task-learning text-task-learning-fg",
    dotClass: "bg-task-learning",
    cssVar: "var(--task-learning)",
  },
  OPS: {
    key: "OPS",
    label: "Meetings & Ops",
    meaning: "Calls, business & admin",
    cardClass: "bg-task-ops text-task-ops-fg",
    dotClass: "bg-task-ops",
    cssVar: "var(--task-ops)",
  },
};

export const CATEGORY_LIST: CategoryMeta[] = [
  TASK_CATEGORIES.URGENT,
  TASK_CATEGORIES.BUILD,
  TASK_CATEGORIES.DESIGN,
  TASK_CATEGORIES.LEARNING,
  TASK_CATEGORIES.OPS,
];

export function getCategoryMeta(category?: string | null): CategoryMeta {
  if (category && category in TASK_CATEGORIES) {
    return TASK_CATEGORIES[category as TaskCategoryKey];
  }
  return TASK_CATEGORIES.BUILD;
}

export function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function parseDateKey(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function getWeekStart(anchor: Date): Date {
  const d = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate());
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day; // Monday start
  d.setDate(d.getDate() + diff);
  return d;
}

export function getWeekDays(anchor: Date): Date[] {
  const start = getWeekStart(anchor);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return d;
  });
}

export function parseStartMinutes(startTime?: string | null): number | null {
  if (!startTime) return null;
  const parts = startTime.split(":").map(Number);
  if (parts.length < 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) {
    return null;
  }
  return parts[0] * 60 + parts[1];
}

export function formatMinutesToHHMM(totalMinutes: number): string {
  const clamped = ((totalMinutes % 1440) + 1440) % 1440;
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function formatTimeRange(
  startTime?: string | null,
  durationMinutes = 60,
): string {
  const startMin = parseStartMinutes(startTime);
  if (startMin === null) return `${durationMinutes}m`;
  return `${formatMinutesToHHMM(startMin)} – ${formatMinutesToHHMM(startMin + durationMinutes)}`;
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}
