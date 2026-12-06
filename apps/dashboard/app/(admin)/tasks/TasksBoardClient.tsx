"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  IconArrowUpRight,
  IconCalendarEvent,
  IconChevronLeft,
  IconChevronRight,
  IconClock,
  IconGitBranch,
  IconLayoutKanban,
  IconPlus,
  IconSearch,
  IconTable,
  IconTargetArrow,
  IconX,
} from "@tabler/icons-react";
import type {
  AdminProjectOut,
  PlanGoalOut,
  TaskDetailOut,
} from "@lerhem/api-client";
import {
  createTaskFullAction,
  updateTaskFullAction,
} from "@/app/actions/tasks";
import PlansWorkspace from "./PlansWorkspace";
import TaskNodeGraphModal from "./TaskNodeGraphModal";
import TaskStatsRow from "./TaskStatsRow";
import {
  CATEGORY_LIST,
  formatDuration,
  formatTimeRange,
  getCategoryMeta,
  getWeekDays,
  parseDateKey,
  parseStartMinutes,
  toDateKey,
  type TaskCategoryKey,
} from "./taskTheme";

interface TasksBoardClientProps {
  tasks: TaskDetailOut[];
  plans: PlanGoalOut[];
  projects: AdminProjectOut[];
}

type ViewMode = "timeline" | "kanban" | "table" | "plans";
type TimelineSpan = "week" | "day";

const HOURS_START = 7;
const HOURS_END = 21;
const HOUR_HEIGHT_PX = 68;
const TIMELINE_HOURS = Array.from(
  { length: HOURS_END - HOURS_START + 1 },
  (_, i) => HOURS_START + i,
);

const KANBAN_COLUMNS = [
  { id: "BACKLOG", label: "Backlog" },
  { id: "IN_PROGRESS", label: "In Progress" },
  { id: "IN_REVIEW", label: "In Review" },
  { id: "DONE", label: "Done" },
] as const;

export default function TasksBoardClient({
  tasks,
  plans,
  projects,
}: TasksBoardClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [viewMode, setViewMode] = useState<ViewMode>("timeline");
  const [timelineSpan, setTimelineSpan] = useState<TimelineSpan>("week");
  const [anchorDateKey, setAnchorDateKey] = useState<string>(() =>
    toDateKey(new Date()),
  );
  const [categoryFilter, setCategoryFilter] = useState<TaskCategoryKey | "ALL">(
    "ALL",
  );
  const [planFilter, setPlanFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  // Create task modal
  const createDialogRef = useRef<HTMLDialogElement>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<TaskCategoryKey>("BUILD");
  const [priority, setPriority] = useState("MEDIUM");
  const [projectId, setProjectId] = useState("");
  const [planGoalId, setPlanGoalId] = useState("");
  const [scheduledDate, setScheduledDate] = useState<string>(() =>
    toDateKey(new Date()),
  );
  const [startTime, setStartTime] = useState("09:00");
  const [durationMinutes, setDurationMinutes] = useState("60");
  const [isClientVisible, setIsClientVisible] = useState(false);

  useEffect(() => {
    const dialog = createDialogRef.current;
    if (!dialog) return;
    if (createOpen && !dialog.open) {
      dialog.showModal();
    } else if (!createOpen && dialog.open) {
      dialog.close();
    }
  }, [createOpen]);

  const anchorDate = useMemo(() => parseDateKey(anchorDateKey), [anchorDateKey]);
  const weekDays = useMemo(() => getWeekDays(anchorDate), [anchorDate]);
  const todayKey = useMemo(() => toDateKey(new Date()), []);

  const selectedTask = useMemo(
    () => tasks.find((t) => t.id === selectedTaskId) ?? null,
    [tasks, selectedTaskId],
  );

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tasks.filter((t) => {
      if (categoryFilter !== "ALL" && (t.category || "BUILD") !== categoryFilter) {
        return false;
      }
      if (planFilter !== "ALL" && t.plan_goal_id !== planFilter) {
        return false;
      }
      if (q) {
        const hay = `${t.title} ${t.description} ${t.project_name} ${t.plan_goal_title}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tasks, categoryFilter, planFilter, searchQuery]);

  // Urgent / Focus right rail tasks (sorted by urgency + soonest date/time)
  const urgentTasks = useMemo(() => {
    const rank: Record<string, number> = {
      URGENT: 0,
      HIGH: 1,
      MEDIUM: 2,
      LOW: 3,
    };
    return filteredTasks
      .filter((t) => t.status !== "DONE")
      .sort((a, b) => {
        const catUrgA = a.category === "URGENT" ? -1 : 0;
        const catUrgB = b.category === "URGENT" ? -1 : 0;
        if (catUrgA !== catUrgB) return catUrgA - catUrgB;
        const pr = (rank[a.priority] ?? 2) - (rank[b.priority] ?? 2);
        if (pr !== 0) return pr;
        const dateA = a.scheduled_date || a.due_date || "9999-12-31";
        const dateB = b.scheduled_date || b.due_date || "9999-12-31";
        return dateA.localeCompare(dateB);
      })
      .slice(0, 6);
  }, [filteredTasks]);

  function openCreateModal(presetDate?: string, presetTime?: string) {
    setCreateError(null);
    if (presetDate) setScheduledDate(presetDate);
    if (presetTime) setStartTime(presetTime);
    setCreateOpen(true);
  }

  function shiftAnchor(deltaDays: number) {
    const next = new Date(anchorDate);
    next.setDate(next.getDate() + deltaDays);
    setAnchorDateKey(toDateKey(next));
  }

  function handleDayClick(dayKey: string) {
    setAnchorDateKey(dayKey);
    setTimelineSpan("day");
    setViewMode("timeline");
  }

  function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setCreateError(null);
    startTransition(async () => {
      const res = await createTaskFullAction({
        title: title.trim(),
        description: description.trim(),
        category,
        priority,
        project_id: projectId || null,
        plan_goal_id: planGoalId || null,
        scheduled_date: scheduledDate || null,
        start_time: startTime ? `${startTime}:00` : null,
        duration_minutes: Math.max(5, Number(durationMinutes) || 60),
        due_date: scheduledDate || null,
        is_client_visible: projectId ? isClientVisible : false,
      });
      if (res.ok) {
        setTitle("");
        setDescription("");
        setProjectId("");
        setPlanGoalId("");
        setIsClientVisible(false);
        setCreateOpen(false);
        router.refresh();
      } else {
        setCreateError(res.message);
      }
    });
  }

  const visibleDays =
    timelineSpan === "day" ? [anchorDate] : weekDays;

  const monthHeading = anchorDate.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  return (
    <div className="space-y-5">
      {/* Top Control Header (Image 1 Style) */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3.5 shadow-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="font-heading text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            {monthHeading}
          </h1>
          <div className="inline-flex items-center rounded-xl border border-border bg-background p-0.5">
            <button
              type="button"
              onClick={() => shiftAnchor(timelineSpan === "day" ? -1 : -7)}
              aria-label={timelineSpan === "day" ? "Previous day" : "Previous week"}
              className="flex size-7 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <IconChevronLeft size={16} stroke={1.75} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setAnchorDateKey(todayKey)}
              className="cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold text-foreground hover:bg-muted"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => shiftAnchor(timelineSpan === "day" ? 1 : 7)}
              aria-label={timelineSpan === "day" ? "Next day" : "Next week"}
              className="flex size-7 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <IconChevronRight size={16} stroke={1.75} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Center View Mode Switcher */}
        <div
          role="tablist"
          aria-label="Task views"
          className="inline-flex items-center rounded-xl border border-border bg-muted/60 p-1"
        >
          {(
            [
              { id: "timeline", label: "Timeline", icon: IconCalendarEvent },
              { id: "kanban", label: "Kanban", icon: IconLayoutKanban },
              { id: "table", label: "Table", icon: IconTable },
              { id: "plans", label: "Plans", icon: IconTargetArrow },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = viewMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setViewMode(tab.id)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-foreground text-background shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Icon size={14} stroke={1.75} aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Right: Span Toggle + Search + New Task */}
        <div className="flex flex-wrap items-center gap-2">
          {viewMode === "timeline" && (
            <div className="inline-flex rounded-xl border border-border bg-background p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setTimelineSpan("day")}
                className={`cursor-pointer rounded-lg px-2.5 py-1 font-medium ${
                  timelineSpan === "day"
                    ? "bg-muted text-foreground font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Day
              </button>
              <button
                type="button"
                onClick={() => setTimelineSpan("week")}
                className={`cursor-pointer rounded-lg px-2.5 py-1 font-medium ${
                  timelineSpan === "week"
                    ? "bg-muted text-foreground font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Week
              </button>
            </div>
          )}

          <div className="relative">
            <IconSearch
              size={14}
              stroke={1.75}
              className="pointer-events-none absolute top-1/2 start-2.5 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search tasks"
              placeholder="Search tasks…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-9 w-40 rounded-xl border border-input bg-background ps-8 pe-2.5 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring"
            />
          </div>

          <button
            type="button"
            onClick={() => openCreateModal(anchorDateKey, "09:00")}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-semibold text-primary-foreground shadow-xs transition-opacity hover:opacity-90"
          >
            <IconPlus size={15} stroke={2} aria-hidden="true" />
            <span>New Task</span>
          </button>
        </div>
      </section>

      {/* Semantic Color Legend & Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCategoryFilter("ALL")}
            className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
              categoryFilter === "ALL"
                ? "border-foreground bg-foreground text-background"
                : "border-border bg-card text-muted-foreground hover:text-foreground"
            }`}
          >
            All ({tasks.length})
          </button>
          {CATEGORY_LIST.map((cat) => {
            const active = categoryFilter === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                title={cat.meaning}
                onClick={() =>
                  setCategoryFilter(active ? "ALL" : cat.key)
                }
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  active
                    ? `${cat.cardClass} border-transparent font-semibold shadow-xs`
                    : "border-border bg-card text-foreground hover:bg-muted"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`size-2.5 rounded-full ${cat.dotClass}`}
                />
                <span>{cat.label}</span>
                <span className="hidden text-[10px] opacity-70 md:inline">
                  · {cat.meaning.split("&")[0].trim()}
                </span>
              </button>
            );
          })}
        </div>

        {planFilter !== "ALL" && (
          <button
            type="button"
            onClick={() => setPlanFilter("ALL")}
            className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-secondary/40 bg-secondary/10 px-2.5 py-1 text-xs font-medium text-secondary"
          >
            <span>
              Plan:{" "}
              {plans.find((p) => p.id === planFilter)?.title ?? "Filtered"}
            </span>
            <IconX size={12} stroke={2} aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Main Split: Left Timeline/Views + Bottom Stats | Right Urgent Rail */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_20.5rem] xl:items-start">
        <div className="min-w-0 space-y-5">
          {/* TIMELINE VIEW (Week or Focused Day by Time & Duration) */}
          {viewMode === "timeline" && (
            <section
              aria-label={
                timelineSpan === "day" ? "Daily task timeline" : "Weekly task timeline"
              }
              className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs"
            >
              {/* Clickable Day Headers */}
              <div
                className="grid border-b border-border bg-muted/30"
                style={{
                  gridTemplateColumns: `3.75rem repeat(${visibleDays.length}, minmax(0, 1fr))`,
                }}
              >
                <div className="flex items-center justify-center border-e border-border p-2 text-[10px] font-semibold text-muted-foreground uppercase">
                  Time
                </div>
                {visibleDays.map((day) => {
                  const key = toDateKey(day);
                  const isToday = key === todayKey;
                  const isSelected = key === anchorDateKey;
                  const dayCount = filteredTasks.filter(
                    (t) => (t.scheduled_date || t.due_date) === key,
                  ).length;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleDayClick(key)}
                      title={`View ${day.toDateString()} hourly timeline`}
                      className={`flex cursor-pointer items-baseline justify-between gap-1 border-e border-border px-3 py-3 text-start transition-colors last:border-e-0 hover:bg-muted/70 ${
                        isSelected && timelineSpan === "day"
                          ? "bg-primary/15"
                          : isToday
                            ? "bg-secondary/10"
                            : ""
                      }`}
                    >
                      <div className="flex items-baseline gap-1.5">
                        <span
                          className={`font-heading text-xl font-bold tabular-nums ${
                            isToday ? "text-secondary" : "text-foreground"
                          }`}
                        >
                          {day.getDate()}
                        </span>
                        <span className="text-xs font-medium text-muted-foreground">
                          {day.toLocaleDateString("en-US", {
                            weekday: "short",
                          })}
                        </span>
                      </div>
                      {dayCount > 0 && (
                        <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-foreground tabular-nums">
                          {dayCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Unscheduled / All-Day Strip for Visible Days */}
              {visibleDays.some((day) => {
                const key = toDateKey(day);
                return filteredTasks.some(
                  (t) =>
                    (t.scheduled_date || t.due_date) === key && !t.start_time,
                );
              }) && (
                <div
                  className="grid border-b border-border bg-muted/15"
                  style={{
                    gridTemplateColumns: `3.75rem repeat(${visibleDays.length}, minmax(0, 1fr))`,
                  }}
                >
                  <div className="flex items-center justify-center border-e border-border px-1 py-2 text-[10px] font-medium text-muted-foreground">
                    Anytime
                  </div>
                  {visibleDays.map((day) => {
                    const key = toDateKey(day);
                    const anytimeTasks = filteredTasks.filter(
                      (t) =>
                        (t.scheduled_date || t.due_date) === key &&
                        !t.start_time,
                    );
                    return (
                      <div
                        key={key}
                        className="space-y-1 border-e border-border p-1.5 last:border-e-0"
                      >
                        {anytimeTasks.map((task) => {
                          const cat = getCategoryMeta(task.category);
                          return (
                            <button
                              key={task.id}
                              type="button"
                              onClick={() => setSelectedTaskId(task.id)}
                              className={`flex w-full cursor-pointer items-center justify-between gap-1 rounded-lg px-2 py-1 text-start text-[11px] font-semibold shadow-2xs transition-opacity hover:opacity-90 ${cat.cardClass}`}
                            >
                              <span className="truncate">{task.title}</span>
                              <span className="shrink-0 text-[10px] opacity-80 tabular-nums">
                                {formatDuration(task.duration_minutes)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Hourly Time-Block Grid */}
              <div className="max-h-[34rem] overflow-y-auto">
                <div
                  className="relative grid"
                  style={{
                    gridTemplateColumns: `3.75rem repeat(${visibleDays.length}, minmax(0, 1fr))`,
                    height: `${TIMELINE_HOURS.length * HOUR_HEIGHT_PX}px`,
                  }}
                >
                  {/* Hour Labels */}
                  <div className="border-e border-border">
                    {TIMELINE_HOURS.map((hour) => (
                      <div
                        key={hour}
                        style={{ height: `${HOUR_HEIGHT_PX}px` }}
                        className="flex items-start justify-end border-b border-border/50 pe-2 pt-1 font-mono text-[10px] text-muted-foreground tabular-nums"
                      >
                        {String(hour).padStart(2, "0")}:00
                      </div>
                    ))}
                  </div>

                  {/* Day Columns */}
                  {visibleDays.map((day) => {
                    const key = toDateKey(day);
                    const timedTasks = filteredTasks.filter(
                      (t) =>
                        (t.scheduled_date || t.due_date) === key &&
                        Boolean(t.start_time),
                    );
                    return (
                      <div
                        key={key}
                        className="relative border-e border-border last:border-e-0"
                      >
                        {/* Clickable Hour Slots */}
                        {TIMELINE_HOURS.map((hour) => (
                          <button
                            key={hour}
                            type="button"
                            aria-label={`Schedule task on ${key} at ${String(hour).padStart(2, "0")}:00`}
                            onClick={() =>
                              openCreateModal(
                                key,
                                `${String(hour).padStart(2, "0")}:00`,
                              )
                            }
                            style={{ height: `${HOUR_HEIGHT_PX}px` }}
                            className="block w-full cursor-pointer border-b border-border/50 transition-colors hover:bg-muted/35"
                          />
                        ))}

                        {/* Positioned Time-Block Task Cards */}
                        {timedTasks.map((task) => {
                          const startMin = parseStartMinutes(task.start_time) ?? HOURS_START * 60;
                          const clampedStart = Math.max(
                            HOURS_START * 60,
                            Math.min((HOURS_END + 1) * 60 - 30, startMin),
                          );
                          const topPx =
                            ((clampedStart - HOURS_START * 60) / 60) *
                            HOUR_HEIGHT_PX;
                          const heightPx = Math.max(
                            46,
                            (task.duration_minutes / 60) * HOUR_HEIGHT_PX - 4,
                          );
                          const cat = getCategoryMeta(task.category);
                          const subTotal = task.subtasks_total ?? 0;
                          const subDone = task.subtasks_done ?? 0;
                          const subPct =
                            subTotal > 0
                              ? Math.round((subDone / subTotal) * 100)
                              : task.status === "DONE"
                                ? 100
                                : 0;

                          return (
                            <button
                              key={task.id}
                              type="button"
                              onClick={() => setSelectedTaskId(task.id)}
                              style={{
                                top: `${topPx + 2}px`,
                                height: `${heightPx}px`,
                              }}
                              className={`absolute inset-x-1.5 z-10 flex cursor-pointer flex-col justify-between overflow-hidden rounded-xl p-2.5 text-start shadow-sm transition-transform hover:scale-[1.01] focus-visible:outline-2 focus-visible:outline-ring ${cat.cardClass}`}
                            >
                              <div className="min-w-0">
                                <div className="flex items-center justify-between gap-1 text-[10px] font-medium opacity-85 tabular-nums">
                                  <span className="truncate">
                                    {formatTimeRange(
                                      task.start_time,
                                      task.duration_minutes,
                                    )}
                                  </span>
                                  {subTotal > 0 && (
                                    <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-black/10 px-1 py-0.5">
                                      <IconGitBranch
                                        size={10}
                                        stroke={2}
                                        aria-hidden="true"
                                      />
                                      {subDone}/{subTotal}
                                    </span>
                                  )}
                                </div>
                                <p
                                  className={`mt-0.5 line-clamp-2 text-xs font-bold leading-snug ${
                                    task.status === "DONE" ? "line-through opacity-70" : ""
                                  }`}
                                >
                                  {task.title}
                                </p>
                              </div>

                              {heightPx >= 64 && (
                                <div className="space-y-1">
                                  {task.project_name && (
                                    <p className="truncate text-[10px] opacity-80">
                                      {task.project_name}
                                    </p>
                                  )}
                                  {subTotal > 0 && (
                                    <div className="h-1 w-full overflow-hidden rounded-full bg-black/15">
                                      <div
                                        className="h-full rounded-full bg-current opacity-80"
                                        style={{ width: `${subPct}%` }}
                                      />
                                    </div>
                                  )}
                                </div>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          )}

          {/* KANBAN VIEW */}
          {viewMode === "kanban" && (
            <section
              aria-label="Kanban task board"
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
            >
              {KANBAN_COLUMNS.map((col) => {
                const colTasks = filteredTasks.filter(
                  (t) => t.status === col.id,
                );
                return (
                  <div
                    key={col.id}
                    className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-3.5 shadow-xs"
                  >
                    <div className="flex items-center justify-between">
                      <h2 className="font-heading text-xs font-bold tracking-wider text-muted-foreground uppercase">
                        {col.label}
                      </h2>
                      <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-foreground tabular-nums">
                        {colTasks.length}
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {colTasks.map((task) => {
                        const cat = getCategoryMeta(task.category);
                        return (
                          <div
                            key={task.id}
                            className={`rounded-xl p-3 shadow-2xs ${cat.cardClass}`}
                          >
                            <button
                              type="button"
                              onClick={() => setSelectedTaskId(task.id)}
                              className="w-full cursor-pointer text-start"
                            >
                              <div className="flex items-center justify-between gap-1 text-[10px] font-medium opacity-80 tabular-nums">
                                <span>{cat.label}</span>
                                <span>
                                  {formatTimeRange(
                                    task.start_time,
                                    task.duration_minutes,
                                  )}
                                </span>
                              </div>
                              <p className="mt-1 text-xs font-bold">
                                {task.title}
                              </p>
                              {(task.subtasks_total ?? 0) > 0 && (
                                <p className="mt-1 inline-flex items-center gap-1 text-[10px] opacity-80 tabular-nums">
                                  <IconGitBranch
                                    size={11}
                                    stroke={2}
                                    aria-hidden="true"
                                  />
                                  {task.subtasks_done}/{task.subtasks_total}{" "}
                                  subtasks
                                </p>
                              )}
                            </button>
                            <div className="mt-2 flex items-center justify-between gap-1 border-t border-black/10 pt-2">
                              <select
                                aria-label={`Status for ${task.title}`}
                                value={task.status}
                                disabled={isPending}
                                onChange={(e) =>
                                  startTransition(async () => {
                                    const res = await updateTaskFullAction(
                                      task.id,
                                      { status: e.target.value },
                                    );
                                    if (res.ok) router.refresh();
                                  })
                                }
                                className="cursor-pointer rounded bg-black/10 px-1.5 py-0.5 text-[10px] font-semibold"
                              >
                                {KANBAN_COLUMNS.map((c) => (
                                  <option
                                    key={c.id}
                                    value={c.id}
                                    className="bg-card text-foreground"
                                  >
                                    {c.label}
                                  </option>
                                ))}
                              </select>
                              <span className="text-[10px] opacity-75 tabular-nums">
                                {task.scheduled_date || task.due_date || ""}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </section>
          )}

          {/* TABLE VIEW */}
          {viewMode === "table" && (
            <section
              aria-label="Tasks table"
              className="overflow-x-auto rounded-2xl border border-border bg-card shadow-xs"
            >
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border bg-muted/40 text-[11px] font-semibold text-muted-foreground uppercase">
                  <tr>
                    <th className="px-4 py-3">Task</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Schedule</th>
                    <th className="px-4 py-3">Nodes</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredTasks.map((task) => {
                    const cat = getCategoryMeta(task.category);
                    return (
                      <tr
                        key={task.id}
                        className="transition-colors hover:bg-muted/35"
                      >
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => setSelectedTaskId(task.id)}
                            className="cursor-pointer text-start font-semibold text-foreground hover:underline"
                          >
                            {task.title}
                          </button>
                          {(task.project_name || task.plan_goal_title) && (
                            <p className="text-[11px] text-muted-foreground">
                              {[task.project_name, task.plan_goal_title]
                                .filter(Boolean)
                                .join(" · ")}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-md px-2 py-0.5 text-[10px] font-semibold ${cat.cardClass}`}
                          >
                            {cat.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground tabular-nums">
                          {task.scheduled_date || task.due_date || "Unscheduled"}
                          {task.start_time
                            ? ` · ${formatTimeRange(task.start_time, task.duration_minutes)}`
                            : ` · ${formatDuration(task.duration_minutes)}`}
                        </td>
                        <td className="px-4 py-3 tabular-nums">
                          {task.subtasks_done ?? 0}/{task.subtasks_total ?? 0}
                        </td>
                        <td className="px-4 py-3 font-medium">
                          {task.status.replace("_", " ")}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </section>
          )}

          {/* PLANS VIEW (Weekly / Monthly / Yearly Goals) */}
          {viewMode === "plans" && (
            <PlansWorkspace
              plans={plans}
              onSelectPlanFilter={(planId) => {
                setPlanFilter(planId);
                setViewMode("timeline");
              }}
            />
          )}

          {/* Bottom Analytics Strip (Image 1 Bottom Row) */}
          <TaskStatsRow tasks={filteredTasks} anchorDate={anchorDate} />
        </div>

        {/* Right Rail: Dark Focus & Urgent Tasks Stack (Image 1 Right Column) */}
        <aside
          aria-label="Urgent and focus tasks"
          className="space-y-4 rounded-2xl border border-border/60 bg-task-surface p-4 text-task-surface-fg shadow-xs"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] text-task-surface-fg/60 tabular-nums">
                {anchorDate.toLocaleDateString("en-US", {
                  weekday: "short",
                  day: "numeric",
                  month: "short",
                })}
              </p>
              <h2 className="font-heading text-lg font-bold">
                Urgent &amp; Focus ({urgentTasks.length})
              </h2>
            </div>
            <button
              type="button"
              onClick={() => openCreateModal(anchorDateKey, "10:00")}
              aria-label="Quick add urgent task"
              className="flex size-8 cursor-pointer items-center justify-center rounded-full bg-white/10 text-task-surface-fg hover:bg-white/20"
            >
              <IconPlus size={15} stroke={2} aria-hidden="true" />
            </button>
          </div>

          {urgentTasks.length === 0 ? (
            <p className="rounded-xl border border-dashed border-white/15 p-4 text-xs text-task-surface-fg/65">
              All clear! Add a task or switch categories to see upcoming focus
              blocks.
            </p>
          ) : (
            <div className="space-y-3">
              {urgentTasks.map((task) => {
                const cat = getCategoryMeta(task.category);
                const subTotal = task.subtasks_total ?? 0;
                const subDone = task.subtasks_done ?? 0;
                const pct =
                  subTotal > 0
                    ? Math.round((subDone / subTotal) * 100)
                    : task.status === "IN_PROGRESS"
                      ? 45
                      : task.status === "IN_REVIEW"
                        ? 80
                        : 0;
                return (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => setSelectedTaskId(task.id)}
                    className={`group flex w-full cursor-pointer flex-col gap-2.5 rounded-2xl p-4 text-start shadow-sm transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-ring ${cat.cardClass}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="flex items-center gap-1 text-[11px] font-medium opacity-80 tabular-nums">
                          <IconClock size={12} stroke={1.75} aria-hidden="true" />
                          <span>
                            {formatTimeRange(
                              task.start_time,
                              task.duration_minutes,
                            )}
                          </span>
                          {task.priority === "URGENT" && (
                            <span className="font-bold">· Urgent</span>
                          )}
                        </p>
                        <h3 className="mt-1 font-heading text-base font-bold leading-snug">
                          {task.title}
                        </h3>
                      </div>
                      <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-current/25 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                        <IconArrowUpRight size={14} stroke={2} aria-hidden="true" />
                      </span>
                    </div>

                    {task.description && (
                      <p className="line-clamp-2 text-xs opacity-80">
                        {task.description}
                      </p>
                    )}

                    <div className="space-y-1 pt-1">
                      <div className="flex items-center justify-between text-[11px] font-semibold tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <IconGitBranch size={12} stroke={2} aria-hidden="true" />
                          {subTotal > 0
                            ? `${subDone}/${subTotal} nodes`
                            : task.status.replace("_", " ")}
                        </span>
                        <span>{pct}%</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/15">
                        <div
                          className="h-full rounded-full bg-current opacity-85"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </aside>
      </div>

      {/* Subtask Connected Node Graph Modal (Image 2 Style) */}
      <TaskNodeGraphModal
        task={selectedTask}
        onClose={() => setSelectedTaskId(null)}
      />

      {/* New Task Dialog */}
      <dialog
        ref={createDialogRef}
        onClose={() => setCreateOpen(false)}
        aria-label="Create task"
        className="m-auto w-[min(94vw,34rem)] rounded-2xl border border-border bg-card p-6 text-foreground shadow-xl"
      >
        <div className="flex items-center justify-between gap-2 pb-4">
          <h2 className="font-heading text-lg font-bold">New Time-Blocked Task</h2>
          <button
            type="button"
            onClick={() => setCreateOpen(false)}
            aria-label="Close modal"
            className="cursor-pointer rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <IconX size={18} stroke={1.75} aria-hidden="true" />
          </button>
        </div>

        {createError && (
          <p className="mb-3 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {createError}
          </p>
        )}

        <form onSubmit={handleCreateSubmit} className="space-y-3.5 text-sm">
          <div>
            <label className="mb-1 block text-xs font-medium">Task Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Build mobile sync API endpoints"
              className="w-full rounded-xl border border-input bg-background px-3.5 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">
              Color / Category Meaning
            </label>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {CATEGORY_LIST.map((cat) => (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => setCategory(cat.key)}
                  className={`flex cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition-all ${
                    category === cat.key
                      ? `${cat.cardClass} border-transparent ring-2 ring-ring`
                      : "border-border bg-background text-foreground hover:bg-muted"
                  }`}
                >
                  <span className={`size-2.5 rounded-full ${cat.dotClass}`} />
                  <span className="truncate">{cat.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="mb-1 block text-xs font-medium">Date</label>
              <input
                type="date"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="w-full rounded-xl border border-input bg-background px-2.5 py-2 text-xs tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Start Time</label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full rounded-xl border border-input bg-background px-2.5 py-2 text-xs tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">
                Duration (min)
              </label>
              <input
                type="number"
                min={5}
                max={720}
                step={5}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                className="w-full rounded-xl border border-input bg-background px-2.5 py-2 text-xs tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">
                Client Project (optional)
              </label>
              <select
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs"
              >
                <option value="">Personal / Standalone</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">
                Weekly / Monthly / Yearly Plan
              </label>
              <select
                value={planGoalId}
                onChange={(e) => setPlanGoalId(e.target.value)}
                className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs"
              >
                <option value="">No linked plan</option>
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    [{p.period_type}] {p.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-xs font-medium">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs"
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </select>
            </div>
            {projectId && (
              <label className="flex cursor-pointer items-center gap-2 self-end pb-2 text-xs font-medium">
                <input
                  type="checkbox"
                  checked={isClientVisible}
                  onChange={(e) => setIsClientVisible(e.target.checked)}
                />
                <span>Show in Client Portal</span>
              </label>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">
              Description (optional)
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Context, deliverables, or meeting link…"
              className="w-full rounded-xl border border-input bg-background px-3.5 py-2 text-xs"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="cursor-pointer rounded-xl border border-border px-4 py-2 text-xs font-medium text-muted-foreground hover:bg-muted"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending || !title.trim()}
              className="cursor-pointer rounded-xl bg-foreground px-4 py-2 text-xs font-semibold text-background hover:bg-foreground/90 disabled:opacity-50"
            >
              {isPending ? "Saving…" : "Create Task"}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
