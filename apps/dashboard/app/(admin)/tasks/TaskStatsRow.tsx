"use client";

import type { TaskDetailOut } from "@lerhem/api-client";
import { CATEGORY_LIST, getWeekDays, toDateKey } from "./taskTheme";

interface TaskStatsRowProps {
  tasks: TaskDetailOut[];
  anchorDate: Date;
}

export default function TaskStatsRow({ tasks, anchorDate }: TaskStatsRowProps) {
  const total = tasks.length;
  const completed = tasks.filter((t) => t.status === "DONE").length;
  const completedPct = total > 0 ? Math.round((completed / total) * 100) : 0;
  const unfulfilledPct = total > 0 ? 100 - completedPct : 0;

  // Semicircle gauge segments (24 ticks)
  const ticks = 24;
  const filledTicks = Math.round((completedPct / 100) * ticks);

  // Category breakdown
  const catCounts = CATEGORY_LIST.map((cat) => {
    const count = tasks.filter((t) => (t.category || "BUILD") === cat.key).length;
    const pct = total > 0 ? Math.round((count / total) * 100) : 0;
    return { ...cat, count, pct };
  }).sort((a, b) => b.count - a.count);

  const top3 = catCounts.slice(0, 3);

  // Weekly activity bars (Mon–Sun around anchorDate)
  const weekDays = getWeekDays(anchorDate);
  const dailyActivity = weekDays.map((d) => {
    const key = toDateKey(d);
    const dayTasks = tasks.filter(
      (t) => (t.scheduled_date || t.due_date) === key,
    );
    const done = dayTasks.filter((t) => t.status === "DONE").length;
    return {
      key,
      label: d.toLocaleDateString("en-US", { weekday: "short" }),
      total: dayTasks.length,
      done,
    };
  });
  const maxDayTotal = Math.max(1, ...dailyActivity.map((d) => d.total));

  return (
    <section
      aria-label="Task analytics summary"
      className="grid grid-cols-1 gap-4 md:grid-cols-3"
    >
      {/* Card 1: Semicircular Task Statistics Gauge */}
      <div className="flex flex-col justify-between rounded-2xl border border-border/50 bg-task-surface p-5 text-task-surface-fg shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-heading text-sm font-semibold">Task Statistics</h3>
          <span className="text-[11px] text-task-surface-fg/60 tabular-nums">
            {total} total
          </span>
        </div>

        <div className="my-3 flex flex-col items-center">
          <svg
            viewBox="0 0 200 112"
            className="h-24 w-48"
            role="img"
            aria-label={`${completedPct}% completed tasks`}
          >
            {Array.from({ length: ticks }, (_, idx) => {
              const angle = Math.PI + (idx / (ticks - 1)) * Math.PI;
              const x1 = 100 + Math.cos(angle) * 68;
              const y1 = 98 + Math.sin(angle) * 68;
              const x2 = 100 + Math.cos(angle) * 86;
              const y2 = 98 + Math.sin(angle) * 86;
              const isFilled = idx < filledTicks;
              return (
                <line
                  key={idx}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={
                    isFilled ? "var(--task-ops)" : "rgba(255,255,255,0.16)"
                  }
                  strokeWidth={4}
                  strokeLinecap="round"
                />
              );
            })}
            <text
              x="100"
              y="84"
              textAnchor="middle"
              fill="currentColor"
              className="font-heading text-2xl font-bold"
            >
              {completedPct}%
            </text>
            <text
              x="100"
              y="102"
              textAnchor="middle"
              fill="currentColor"
              opacity={0.6}
              className="text-[10px]"
            >
              {completedPct >= 70
                ? "Strong momentum"
                : total === 0
                  ? "No tasks yet"
                  : "In progress"}
            </text>
          </svg>
        </div>

        <div className="grid grid-cols-2 gap-3 border-t border-white/10 pt-3">
          <div>
            <p className="font-heading text-xl font-bold tabular-nums">
              {completedPct}%
            </p>
            <p className="text-[11px] text-task-surface-fg/60">
              Completed ({completed})
            </p>
          </div>
          <div className="text-end">
            <p className="font-heading text-xl font-bold tabular-nums">
              {unfulfilledPct}%
            </p>
            <p className="text-[11px] text-task-surface-fg/60">
              Remaining ({total - completed})
            </p>
          </div>
        </div>
      </div>

      {/* Card 2: Task Type Semantic Breakdown */}
      <div className="flex flex-col justify-between rounded-2xl border border-border/50 bg-task-surface p-5 text-task-surface-fg shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-heading text-sm font-semibold">Task Type</h3>
          <span className="text-[11px] text-task-surface-fg/60">
            By meaning
          </span>
        </div>

        <div className="my-3 flex items-center justify-center gap-3">
          {top3.map((cat, idx) => {
            const size = idx === 0 ? "size-20" : idx === 1 ? "size-16" : "size-14";
            return (
              <div
                key={cat.key}
                className={`flex flex-col items-center justify-center rounded-full text-center shadow-sm ${size} ${cat.cardClass}`}
                title={`${cat.label}: ${cat.meaning} (${cat.count} tasks)`}
              >
                <span className="font-heading text-sm font-bold tabular-nums">
                  {cat.pct}%
                </span>
                <span className="max-w-[90%] truncate text-[9px] font-medium opacity-85">
                  {cat.label}
                </span>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-3 gap-2 border-t border-white/10 pt-3 text-xs tabular-nums">
          {top3.map((cat) => (
            <div key={cat.key} className="min-w-0">
              <p className="font-heading text-base font-bold">{cat.count}</p>
              <p className="truncate text-[10px] text-task-surface-fg/65">
                {cat.label}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Card 3: Weekly Activity Bar Chart */}
      <div className="flex flex-col justify-between rounded-2xl border border-border/50 bg-task-surface p-5 text-task-surface-fg shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-heading text-sm font-semibold">Your Activity</h3>
          <span className="text-[11px] text-task-surface-fg/60 tabular-nums">
            This week
          </span>
        </div>

        <div className="my-3 flex h-28 items-end justify-between gap-2 px-1">
          {dailyActivity.map((day) => {
            const totalH = Math.max(
              8,
              Math.round((day.total / maxDayTotal) * 100),
            );
            const doneH =
              day.total > 0 ? Math.round((day.done / day.total) * totalH) : 0;
            return (
              <div
                key={day.key}
                className="flex flex-1 flex-col items-center gap-1.5"
                title={`${day.label}: ${day.done}/${day.total} done`}
              >
                <div className="relative flex h-22 w-full max-w-6 items-end justify-center overflow-hidden rounded-t-md bg-white/10">
                  <div
                    className="w-full rounded-t-md bg-white/25 transition-[height] duration-200"
                    style={{ height: `${totalH}%` }}
                  />
                  {doneH > 0 && (
                    <div
                      className="absolute bottom-0 w-full rounded-t-md bg-task-build transition-[height] duration-200"
                      style={{ height: `${doneH}%` }}
                    />
                  )}
                </div>
                <span className="text-[10px] text-task-surface-fg/65">
                  {day.label}
                </span>
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between border-t border-white/10 pt-3 text-[11px] text-task-surface-fg/65 tabular-nums">
          <span>
            Week scheduled:{" "}
            <strong className="text-task-surface-fg">
              {dailyActivity.reduce((acc, d) => acc + d.total, 0)}
            </strong>
          </span>
          <span>
            Closed:{" "}
            <strong className="text-task-ops">
              {dailyActivity.reduce((acc, d) => acc + d.done, 0)}
            </strong>
          </span>
        </div>
      </div>
    </section>
  );
}
