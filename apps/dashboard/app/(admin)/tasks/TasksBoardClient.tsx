"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  IconArrowLeft,
  IconArrowUpRight,
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconGitBranch,
  IconMinus,
  IconPin,
  IconPinnedFilled,
  IconPlus,
  IconSearch,
  IconTargetArrow,
  IconX,
} from "@tabler/icons-react";
import type {
  AdminProjectOut,
  PlanGoalOut,
  TaskDetailOut,
} from "@lerhem/api-client";
import { createTaskFullAction } from "@/app/actions/tasks";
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

type SurfaceMode = "timeline" | "plans";
type TimelineSpan = "week" | "day";

const HOURS_START = 6;
const HOURS_END = 22;
const HOUR_HEIGHT_PX = 76;
const TIMELINE_HOURS = Array.from(
  { length: HOURS_END - HOURS_START + 1 },
  (_, i) => HOURS_START + i,
);

export default function TasksBoardClient({
  tasks,
  plans,
  projects,
}: TasksBoardClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [surfaceMode, setSurfaceMode] = useState<SurfaceMode>("timeline");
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

  // Floating Year Goals overlay dialog (pinnable so it does not minimize)
  const [goalsDialogOpen, setGoalsDialogOpen] = useState(true);
  const [goalsDialogPinned, setGoalsDialogPinned] = useState(false);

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

  // Escape minimizes Year Goals overlay only when NOT pinned
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === "Escape" &&
        goalsDialogOpen &&
        !goalsDialogPinned &&
        !selectedTaskId &&
        !createOpen
      ) {
        setGoalsDialogOpen(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [goalsDialogOpen, goalsDialogPinned, selectedTaskId, createOpen]);

  const anchorDate = useMemo(() => parseDateKey(anchorDateKey), [anchorDateKey]);
  const weekDays = useMemo(() => getWeekDays(anchorDate), [anchorDate]);
  const [todayKey, setTodayKey] = useState(() => toDateKey(new Date()));

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const scheduleMidnightRefresh = () => {
      const now = new Date();
      const nextMidnight = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 1,
        0,
        0,
        1,
      );
      const delayMs = Math.max(1000, nextMidnight.getTime() - now.getTime());
      timer = setTimeout(() => {
        setTodayKey(toDateKey(new Date()));
        scheduleMidnightRefresh();
      }, delayMs);
    };
    scheduleMidnightRefresh();
    return () => clearTimeout(timer);
  }, []);

  const selectedTask = useMemo(
    () => tasks.find((t) => t.id === selectedTaskId) ?? null,
    [tasks, selectedTaskId],
  );

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tasks.filter((t) => {
      if (
        categoryFilter !== "ALL" &&
        (t.category || "BUILD") !== categoryFilter
      ) {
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

  const undatedTasks = useMemo(
    () => filteredTasks.filter((t) => !t.scheduled_date && !t.due_date),
    [filteredTasks],
  );

  // Floating Year Goals list
  const yearGoals = useMemo(() => {
    return plans.filter((p) => {
      if (p.period_type !== "YEARLY") return false;
      if (
        categoryFilter !== "ALL" &&
        (p.category || "BUILD") !== categoryFilter
      ) {
        return false;
      }
      return true;
    });
  }, [plans, categoryFilter]);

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
    setSurfaceMode("timeline");
  }

  function handleSelectTask(taskId: string) {
    setSelectedTaskId(taskId);
    if (!goalsDialogPinned) {
      setGoalsDialogOpen(false);
    }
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

  const visibleDays = timelineSpan === "day" ? [anchorDate] : weekDays;

  const monthHeading = anchorDate.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const activeCategoryMeta =
    categoryFilter === "ALL" ? null : getCategoryMeta(categoryFilter);

  return (
    <div className="relative flex min-h-[calc(100dvh-7.5rem)] flex-col gap-6">
      {/* FULL-PAGE CALENDAR / PLANS WORKSPACE (Edge-to-Edge, No Card Shell) */}
      <section className="flex flex-1 flex-col">
        {/* Top Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          {/* Left: Month, Year + Navigation */}
          <div className="flex items-center gap-3">
            <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {monthHeading}
            </h1>
            <div className="inline-flex items-center gap-0.5 rounded-full border border-border bg-muted/40 p-0.5">
              <button
                type="button"
                onClick={() => shiftAnchor(timelineSpan === "day" ? -1 : -7)}
                aria-label={
                  timelineSpan === "day" ? "Previous day" : "Previous week"
                }
                className="flex size-7 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-background hover:text-foreground"
              >
                <IconChevronLeft size={15} stroke={1.75} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const freshToday = toDateKey(new Date());
                  setTodayKey(freshToday);
                  setAnchorDateKey(freshToday);
                }}
                className="cursor-pointer rounded-full px-2.5 py-0.5 text-xs font-semibold text-foreground hover:bg-background"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => shiftAnchor(timelineSpan === "day" ? 1 : 7)}
                aria-label={timelineSpan === "day" ? "Next day" : "Next week"}
                className="flex size-7 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-background hover:text-foreground"
              >
                <IconChevronRight size={15} stroke={1.75} aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Center: Sleek Dark Pill Switcher */}
          <div
            role="tablist"
            aria-label="Workspace mode"
            className="inline-flex items-center rounded-full bg-task-surface p-1 text-task-surface-fg"
          >
            <button
              type="button"
              role="tab"
              aria-selected={
                surfaceMode === "timeline" && timelineSpan === "week"
              }
              onClick={() => {
                setSurfaceMode("timeline");
                setTimelineSpan("week");
              }}
              className={`cursor-pointer rounded-full px-4 py-1 text-xs font-semibold transition-colors ${
                surfaceMode === "timeline" && timelineSpan === "week"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-task-surface-fg/70 hover:text-task-surface-fg"
              }`}
            >
              Week
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={
                surfaceMode === "timeline" && timelineSpan === "day"
              }
              onClick={() => {
                setSurfaceMode("timeline");
                setTimelineSpan("day");
              }}
              className={`cursor-pointer rounded-full px-4 py-1 text-xs font-semibold transition-colors ${
                surfaceMode === "timeline" && timelineSpan === "day"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-task-surface-fg/70 hover:text-task-surface-fg"
              }`}
            >
              Day
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={surfaceMode === "plans"}
              onClick={() => setSurfaceMode("plans")}
              className={`cursor-pointer rounded-full px-4 py-1 text-xs font-semibold transition-colors ${
                surfaceMode === "plans"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-task-surface-fg/70 hover:text-task-surface-fg"
              }`}
            >
              Goals
            </button>
          </div>

          {/* Right: Urgent Tasks Toggle + New Task */}
          <div className="flex flex-wrap items-center gap-2">
            {planFilter !== "ALL" && (
              <button
                type="button"
                onClick={() => setPlanFilter("ALL")}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-secondary/15 px-2.5 py-1 text-xs font-semibold text-secondary"
              >
                <span className="max-w-32 truncate">
                  {plans.find((p) => p.id === planFilter)?.title ?? "Goal"}
                </span>
                <IconX size={12} stroke={2} aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                setGoalsDialogOpen((prev) =>
                  prev && goalsDialogPinned ? true : !prev,
                )
              }
              aria-expanded={goalsDialogOpen}
              className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors ${
                goalsDialogOpen
                  ? "border-task-surface bg-task-surface text-task-surface-fg"
                  : "border-border bg-background text-foreground hover:bg-muted"
              }`}
            >
              <IconTargetArrow size={14} stroke={2} aria-hidden="true" />
              <span>Year Goals ({yearGoals.length})</span>
              {goalsDialogPinned && (
                <IconPinnedFilled
                  size={12}
                  className="text-primary"
                  aria-hidden="true"
                />
              )}
            </button>

            <button
              type="button"
              onClick={() => openCreateModal(anchorDateKey, "09:00")}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-secondary px-4 text-xs font-semibold text-secondary-foreground shadow-xs transition-opacity hover:opacity-90"
            >
              <IconPlus size={15} stroke={2.25} aria-hidden="true" />
              <span>New Task</span>
            </button>
          </div>
        </div>

        {/* Utility Bar: Search + Semantic Color Legend */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex items-center">
              <IconSearch
                size={14}
                stroke={1.75}
                className="pointer-events-none absolute start-0 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Search tasks"
                placeholder="Search task, project, or plan…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-52 bg-transparent py-1 ps-5 pe-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none"
              />
            </div>

            <span aria-hidden="true" className="hidden h-4 w-px bg-border sm:inline-block" />

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCategoryFilter("ALL")}
                className={`cursor-pointer rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${
                  categoryFilter === "ALL"
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                All
              </button>
              {CATEGORY_LIST.map((cat) => {
                const active = categoryFilter === cat.key;
                return (
                  <button
                    key={cat.key}
                    type="button"
                    title={`${cat.label}: ${cat.meaning}`}
                    onClick={() =>
                      setCategoryFilter(active ? "ALL" : cat.key)
                    }
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-all ${
                      active
                        ? `${cat.cardClass} font-semibold shadow-2xs`
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`size-2.5 rounded-full ${cat.dotClass}`}
                    />
                    <span>{cat.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
            {surfaceMode === "timeline" && timelineSpan === "day" ? (
              <button
                type="button"
                onClick={() => setTimelineSpan("week")}
                className="inline-flex cursor-pointer items-center gap-1 font-semibold text-secondary hover:underline"
              >
                <IconArrowLeft size={12} stroke={2} aria-hidden="true" />
                <span>Back to Sun–Sat week</span>
              </button>
            ) : activeCategoryMeta ? (
              <span>
                <strong className="text-foreground">
                  {activeCategoryMeta.label}:
                </strong>{" "}
                {activeCategoryMeta.meaning}
              </span>
            ) : (
              <span>Click any day for hourly timeline · Click any task for node graph</span>
            )}
          </div>
        </div>

        {/* FULL-PAGE TIMELINE OR PLANS BODY */}
        {surfaceMode === "plans" ? (
          <div className="py-5">
            <PlansWorkspace
              plans={plans}
              onSelectPlanFilter={(planId) => {
                setPlanFilter(planId);
                setSurfaceMode("timeline");
              }}
            />
          </div>
        ) : (
          <div className="flex flex-1 flex-col">
            {/* Clickable Day Headers (Sun -> Sat) */}
            <div
              className="grid border-b border-border/70"
              style={{
                gridTemplateColumns: `3.75rem repeat(${visibleDays.length}, minmax(0, 1fr))`,
              }}
            >
              <div className="border-e border-border/50" />
              {visibleDays.map((day) => {
                const key = toDateKey(day);
                const isToday = key === todayKey;
                const isSelected = key === anchorDateKey;
                const dayTasksCount = filteredTasks.filter(
                  (t) => (t.scheduled_date || t.due_date) === key,
                ).length;

                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleDayClick(key)}
                    title={`Open ${day.toDateString()} hourly timeline`}
                    className={`relative flex cursor-pointer items-baseline justify-center gap-1 px-2 py-4 transition-colors hover:bg-muted/40 ${
                      isToday || (timelineSpan === "day" && isSelected)
                        ? "bg-secondary/[0.06]"
                        : ""
                    }`}
                  >
                    <span
                      className={`font-heading text-2xl font-bold tabular-nums sm:text-3xl ${
                        isToday ? "text-foreground" : "text-muted-foreground/75"
                      }`}
                    >
                      {day.getDate()}
                    </span>
                    <span className="text-xs font-medium text-muted-foreground">
                      / {day.toLocaleDateString("en-US", { weekday: "short" })}
                    </span>
                    {dayTasksCount > 0 && (
                      <span className="ms-1 rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-foreground tabular-nums">
                        {dayTasksCount}
                      </span>
                    )}
                    {isToday && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-4 bottom-0 h-0.5 rounded-full bg-foreground"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Undated / Backlog Queue (tasks with neither scheduled_date nor due_date) */}
            {undatedTasks.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 border-b border-border/60 bg-muted/20 px-3 py-2">
                <span className="me-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Unscheduled ({undatedTasks.length})
                </span>
                {undatedTasks.map((task) => {
                  const cat = getCategoryMeta(task.category);
                  return (
                    <button
                      key={task.id}
                      type="button"
                      onClick={() => handleSelectTask(task.id)}
                      className={`inline-flex max-w-60 cursor-pointer items-center gap-1.5 rounded-xl px-2.5 py-1 text-start text-[11px] font-semibold shadow-2xs transition-transform hover:scale-[1.01] ${cat.cardClass}`}
                    >
                      <span
                        className={`truncate ${
                          task.status === "DONE" ? "line-through opacity-70" : ""
                        }`}
                      >
                        {task.title}
                      </span>
                      <span className="shrink-0 text-[10px] opacity-75 tabular-nums">
                        {formatDuration(task.duration_minutes)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Anytime / Unscheduled & Off-Hours Tasks Strip */}
            {visibleDays.some((day) => {
              const key = toDateKey(day);
              return filteredTasks.some((t) => {
                if ((t.scheduled_date || t.due_date) !== key) return false;
                if (!t.start_time) return true;
                const mins = parseStartMinutes(t.start_time);
                return (
                  mins !== null &&
                  (mins < HOURS_START * 60 || mins >= (HOURS_END + 1) * 60)
                );
              });
            }) && (
              <div
                className="grid border-b border-border/60 bg-muted/15"
                style={{
                  gridTemplateColumns: `3.75rem repeat(${visibleDays.length}, minmax(0, 1fr))`,
                }}
              >
                <div className="flex items-center justify-end border-e border-border/50 pe-2 text-[10px] font-medium text-muted-foreground">
                  Any
                </div>
                {visibleDays.map((day) => {
                  const key = toDateKey(day);
                  const anytime = filteredTasks.filter((t) => {
                    if ((t.scheduled_date || t.due_date) !== key) return false;
                    if (!t.start_time) return true;
                    const mins = parseStartMinutes(t.start_time);
                    return (
                      mins !== null &&
                      (mins < HOURS_START * 60 || mins >= (HOURS_END + 1) * 60)
                    );
                  });
                  return (
                    <div key={key} className="space-y-1 p-1.5">
                      {anytime.map((task) => {
                        const cat = getCategoryMeta(task.category);
                        return (
                          <button
                            key={task.id}
                            type="button"
                            onClick={() => handleSelectTask(task.id)}
                            className={`flex w-full cursor-pointer items-center justify-between gap-1 rounded-xl px-2.5 py-1.5 text-start text-[11px] font-semibold shadow-2xs transition-transform hover:scale-[1.01] ${cat.cardClass}`}
                          >
                            <span className="truncate">{task.title}</span>
                            <span className="shrink-0 text-[10px] opacity-75 tabular-nums">
                              {task.start_time
                                ? formatTimeRange(
                                    task.start_time,
                                    task.duration_minutes,
                                  )
                                : formatDuration(task.duration_minutes)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Full-Width Hourly Time-Block Grid */}
            <div className="flex-1 overflow-x-auto">
              <div
                className="relative grid min-w-[44rem]"
                style={{
                  gridTemplateColumns: `3.75rem repeat(${visibleDays.length}, minmax(0, 1fr))`,
                  height: `${TIMELINE_HOURS.length * HOUR_HEIGHT_PX}px`,
                }}
              >
                {/* Hour Axis */}
                <div className="border-e border-border/50">
                  {TIMELINE_HOURS.map((hour) => (
                    <div
                      key={hour}
                      style={{ height: `${HOUR_HEIGHT_PX}px` }}
                      className="flex items-start justify-end pe-3 pt-1 font-mono text-[11px] text-muted-foreground/80 tabular-nums"
                    >
                      {String(hour).padStart(2, "0")}:00
                    </div>
                  ))}
                </div>

                {/* Day Columns */}
                {visibleDays.map((day) => {
                  const key = toDateKey(day);
                  const isToday = key === todayKey;
                  const timedTasks = filteredTasks
                    .filter((t) => {
                      if ((t.scheduled_date || t.due_date) !== key || !t.start_time) {
                        return false;
                      }
                      const mins = parseStartMinutes(t.start_time);
                      return (
                        mins !== null &&
                        mins >= HOURS_START * 60 &&
                        mins < (HOURS_END + 1) * 60
                      );
                    })
                    .map((task) => {
                      const startMin =
                        parseStartMinutes(task.start_time) ?? HOURS_START * 60;
                      const endMin = startMin + Math.max(30, task.duration_minutes);
                      return { task, startMin, endMin };
                    })
                    .sort(
                      (a, b) =>
                        a.startMin - b.startMin || b.endMin - a.endMin,
                    );

                  // Allocate horizontal lanes for overlapping tasks within each cluster
                  const layoutItems: Array<{
                    task: TaskDetailOut;
                    startMin: number;
                    lane: number;
                    totalLanes: number;
                  }> = [];
                  let clusterStart = 0;
                  while (clusterStart < timedTasks.length) {
                    let clusterEnd = clusterStart + 1;
                    let maxEnd = timedTasks[clusterStart]!.endMin;
                    while (
                      clusterEnd < timedTasks.length &&
                      timedTasks[clusterEnd]!.startMin < maxEnd
                    ) {
                      maxEnd = Math.max(maxEnd, timedTasks[clusterEnd]!.endMin);
                      clusterEnd++;
                    }
                    const laneEnds: number[] = [];
                    const assigned: Array<{
                      task: TaskDetailOut;
                      startMin: number;
                      lane: number;
                    }> = [];
                    for (let i = clusterStart; i < clusterEnd; i++) {
                      const item = timedTasks[i]!;
                      let laneIdx = laneEnds.findIndex(
                        (end) => end <= item.startMin,
                      );
                      if (laneIdx === -1) {
                        laneIdx = laneEnds.length;
                        laneEnds.push(item.endMin);
                      } else {
                        laneEnds[laneIdx] = item.endMin;
                      }
                      assigned.push({
                        task: item.task,
                        startMin: item.startMin,
                        lane: laneIdx,
                      });
                    }
                    const totalLanes = Math.max(1, laneEnds.length);
                    for (const entry of assigned) {
                      layoutItems.push({ ...entry, totalLanes });
                    }
                    clusterStart = clusterEnd;
                  }

                  return (
                    <div
                      key={key}
                      className={`relative border-e border-border/40 last:border-e-0 ${
                        isToday ? "bg-secondary/[0.04]" : ""
                      }`}
                    >
                      {/* Clickable Hour Slots */}
                      {TIMELINE_HOURS.map((hour) => (
                        <button
                          key={hour}
                          type="button"
                          aria-label={`Add task on ${key} at ${String(hour).padStart(2, "0")}:00`}
                          onClick={() =>
                            openCreateModal(
                              key,
                              `${String(hour).padStart(2, "0")}:00`,
                            )
                          }
                          style={{ height: `${HOUR_HEIGHT_PX}px` }}
                          className="block w-full cursor-pointer border-b border-border/40 transition-colors hover:bg-muted/35"
                        />
                      ))}

                      {/* Time-Blocked Rounded Semantic Cards */}
                      {layoutItems.map(({ task, startMin, lane, totalLanes }) => {
                        const topPx =
                          ((startMin - HOURS_START * 60) / 60) *
                          HOUR_HEIGHT_PX;
                        const maxGridHeight =
                          TIMELINE_HOURS.length * HOUR_HEIGHT_PX - topPx - 6;
                        const heightPx = Math.max(
                          56,
                          Math.min(
                            maxGridHeight,
                            (task.duration_minutes / 60) * HOUR_HEIGHT_PX - 6,
                          ),
                        );
                        const cat = getCategoryMeta(task.category);
                        const subtasks = task.subtasks ?? [];
                        const subTotal = subtasks.length;
                        const subDone = subtasks.filter(
                          (s) => s.status === "DONE",
                        ).length;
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
                            onClick={() => handleSelectTask(task.id)}
                            style={{
                              top: `${topPx + 3}px`,
                              height: `${heightPx}px`,
                              left: `calc(${(lane / totalLanes) * 100}% + 4px)`,
                              width: `calc(${(1 / totalLanes) * 100}% - 8px)`,
                            }}
                            className={`absolute z-10 flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl p-3 text-start shadow-sm transition-transform hover:scale-[1.015] focus-visible:outline-2 focus-visible:outline-ring ${cat.cardClass}`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-start justify-between gap-1">
                                <p
                                  className={`line-clamp-2 text-xs font-bold leading-snug ${
                                    task.status === "DONE"
                                      ? "line-through opacity-70"
                                      : ""
                                  }`}
                                >
                                  {task.title}
                                </p>
                                {subTotal > 0 && (
                                  <IconGitBranch
                                    size={13}
                                    stroke={2}
                                    className="shrink-0 opacity-75"
                                    aria-hidden="true"
                                  />
                                )}
                              </div>
                              <p className="mt-0.5 text-[10px] font-medium opacity-80 tabular-nums">
                                {formatTimeRange(
                                  task.start_time,
                                  task.duration_minutes,
                                )}
                              </p>
                            </div>

                            {heightPx >= 112 && subTotal > 0 && (
                              <div className="mt-2 space-y-1 border-t border-black/10 pt-1.5">
                                <div className="flex items-center justify-between text-[10px] font-semibold opacity-80 tabular-nums">
                                  <span>
                                    Completed {subDone}/{subTotal}
                                  </span>
                                  <span>{subPct}%</span>
                                </div>
                                <div className="h-1 w-full overflow-hidden rounded-full bg-black/15">
                                  <div
                                    className="h-full rounded-full bg-current opacity-85"
                                    style={{ width: `${subPct}%` }}
                                  />
                                </div>
                                <ul className="space-y-0.5 pt-0.5 text-[10px]">
                                  {subtasks.slice(0, 3).map((st) => (
                                    <li
                                      key={st.id}
                                      className="flex items-center gap-1 truncate"
                                    >
                                      <span className="inline-flex size-3 shrink-0 items-center justify-center rounded-sm bg-black/15">
                                        {st.status === "DONE" && (
                                          <IconCheck
                                            size={9}
                                            stroke={2.5}
                                            aria-hidden="true"
                                          />
                                        )}
                                      </span>
                                      <span
                                        className={`truncate ${
                                          st.status === "DONE"
                                            ? "line-through opacity-65"
                                            : ""
                                        }`}
                                      >
                                        {st.title}
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            {heightPx < 112 && subTotal > 0 && (
                              <div className="mt-1 flex items-center gap-1.5 text-[10px] font-semibold opacity-80 tabular-nums">
                                <div className="h-1 flex-1 overflow-hidden rounded-full bg-black/15">
                                  <div
                                    className="h-full rounded-full bg-current opacity-85"
                                    style={{ width: `${subPct}%` }}
                                  />
                                </div>
                                <span>
                                  {subDone}/{subTotal}
                                </span>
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
          </div>
        )}
      </section>

      {/* Bottom 3 Analytics Cards */}
      <TaskStatsRow tasks={filteredTasks} anchorDate={anchorDate} />

      {/* FLOATING PINNABLE YEAR GOALS OVERLAY DIALOG (Sits ON TOP of the Calendar) */}
      {goalsDialogOpen ? (
        <aside
          role="dialog"
          aria-modal="false"
          aria-label="Year goals panel"
          className="fixed end-6 bottom-6 z-30 flex max-h-[min(76dvh,38rem)] w-[min(92vw,22rem)] flex-col overflow-hidden rounded-3xl border border-white/15 bg-task-surface/95 text-task-surface-fg shadow-2xl backdrop-blur-md"
        >
          {/* Floating Dialog Header with Pin + Minimize */}
          <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
            <div className="min-w-0">
              <p className="text-[10px] font-medium text-task-surface-fg/60 tabular-nums">
                {anchorDate.getFullYear()} North Star
                {goalsDialogPinned ? " · Pinned" : ""}
              </p>
              <h2 className="font-heading text-lg font-bold tracking-tight">
                Year Goals ({yearGoals.length})
              </h2>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setGoalsDialogPinned((prev) => !prev)}
                aria-pressed={goalsDialogPinned}
                title={
                  goalsDialogPinned
                    ? "Unpin dialog (allow minimizing)"
                    : "Pin dialog so it stays open"
                }
                className={`flex size-8 cursor-pointer items-center justify-center rounded-full transition-colors ${
                  goalsDialogPinned
                    ? "bg-primary text-primary-foreground"
                    : "bg-white/10 text-task-surface-fg/80 hover:bg-white/20"
                }`}
              >
                {goalsDialogPinned ? (
                  <IconPinnedFilled size={15} stroke={2} aria-hidden="true" />
                ) : (
                  <IconPin size={15} stroke={1.75} aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                disabled={goalsDialogPinned}
                onClick={() => setGoalsDialogOpen(false)}
                title={
                  goalsDialogPinned
                    ? "Unpin first to minimize"
                    : "Minimize year goals"
                }
                aria-label="Minimize year goals"
                className="flex size-8 cursor-pointer items-center justify-center rounded-full bg-white/10 text-task-surface-fg/80 transition-colors hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-35"
              >
                <IconMinus size={15} stroke={2} aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Quick Category Pills inside Floating Dialog */}
          <div className="flex flex-wrap items-center gap-1.5 border-b border-white/10 px-4 py-2.5">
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
                  className={`cursor-pointer rounded-full px-2.5 py-0.5 text-[10px] font-semibold transition-colors ${
                    active
                      ? cat.cardClass
                      : "bg-white/10 text-task-surface-fg/80 hover:bg-white/15"
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          {/* Scrollable Vivid Semantic Year Goal Cards */}
          <div className="flex-1 space-y-2.5 overflow-y-auto p-3.5">
            {yearGoals.length === 0 ? (
              <div className="space-y-3 rounded-2xl border border-dashed border-white/15 p-4 text-xs text-task-surface-fg/65">
                <p>
                  No yearly goals yet. Map your yearly goals and break them into
                  monthly and weekly plans.
                </p>
                <button
                  type="button"
                  onClick={() => setSurfaceMode("plans")}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-primary px-3 py-1.5 text-[11px] font-semibold text-primary-foreground hover:opacity-90"
                >
                  <IconPlus size={13} stroke={2} aria-hidden="true" />
                  <span>Open Goals Map</span>
                </button>
              </div>
            ) : (
              yearGoals.map((goal) => {
                const cat = getCategoryMeta(goal.category);
                const childPlansCount = plans.filter(
                  (p) => p.parent_id === goal.id,
                ).length;
                const pct = goal.progress_percent ?? 0;
                return (
                  <button
                    key={goal.id}
                    type="button"
                    onClick={() => setSurfaceMode("plans")}
                    className={`group flex w-full cursor-pointer flex-col gap-2.5 rounded-2xl p-3.5 text-start shadow-sm transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-ring ${cat.cardClass}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[10px] font-medium opacity-80 tabular-nums">
                          {goal.period_start} → {goal.period_end}
                          {childPlansCount > 0
                            ? ` · ${childPlansCount} ${childPlansCount === 1 ? "plan" : "plans"}`
                            : ""}
                        </p>
                        <h3 className="mt-0.5 font-heading text-base font-bold leading-snug">
                          {goal.title}
                        </h3>
                      </div>
                      <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-current/30 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                        <IconArrowUpRight size={14} stroke={2} aria-hidden="true" />
                      </span>
                    </div>

                    {goal.description && (
                      <p className="line-clamp-2 text-[11px] opacity-80">
                        {goal.description}
                      </p>
                    )}

                    <div className="flex items-center gap-2 text-[10px] font-semibold tabular-nums">
                      <span className="shrink-0 rounded-full bg-task-surface px-2 py-0.5 text-[10px] text-task-surface-fg">
                        {goal.status}
                      </span>
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-black/15">
                        <div
                          className="h-full rounded-full bg-current opacity-85"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="shrink-0">{pct}%</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>
      ) : (
        /* Minimized Floating Pill */
        <button
          type="button"
          onClick={() => setGoalsDialogOpen(true)}
          className="fixed end-6 bottom-6 z-30 inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/15 bg-task-surface px-4 py-2.5 text-xs font-semibold text-task-surface-fg shadow-xl transition-transform hover:scale-105"
        >
          <span className="size-2 rounded-full bg-primary" aria-hidden="true" />
          <span>Year Goals ({yearGoals.length})</span>
        </button>
      )}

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
          <h2 className="font-heading text-lg font-bold">
            New Time-Blocked Task
          </h2>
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
              <label className="mb-1 block text-xs font-medium">
                Start Time
              </label>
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
                Goal / Plan Alignment
              </label>
              <select
                value={planGoalId}
                onChange={(e) => setPlanGoalId(e.target.value)}
                className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs"
              >
                <option value="">No linked goal/plan</option>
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
