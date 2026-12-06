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

  const ticks = 28;
  const filledTicks = Math.round((completedPct / 100) * ticks);

  const catCounts = CATEGORY_LIST.map((cat) => {
    const count = tasks.filter(
      (t) => (t.category || "BUILD") === cat.key,
    ).length;
    const pct = total > 0 ? Math.round((count / total) * 100) : 0;
    return { ...cat, count, pct };
  }).sort((a, b) => b.count - a.count);

  const top3 = catCounts.slice(0, 3);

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
  const peakIdx = dailyActivity.reduce(
    (best, curr, idx) => (curr.total > dailyActivity[best].total ? idx : best),
    0,
  );
  const weekClosed = dailyActivity.reduce((acc, d) => acc + d.done, 0);

  return (
    <section
      aria-label="Task analytics summary"
      className="grid grid-cols-1 gap-3 pt-2 md:grid-cols-3"
    >
      {/* Card 1: Task Statistics Semicircular Gauge */}
      <div className="flex flex-col justify-between rounded-2xl border border-border/50 bg-task-surface p-4 text-task-surface-fg shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-heading text-sm font-semibold">Task Statistics</h3>
          <span className="text-[11px] text-task-surface-fg/55 tabular-nums">
            All Time
          </span>
        </div>

        <div className="my-2 flex flex-col items-center">
          <svg
            viewBox="0 0 220 116"
            className="h-24 w-52"
            role="img"
            aria-label={`${completedPct}% completed tasks`}
          >
            {Array.from({ length: ticks }, (_, idx) => {
              const angle = Math.PI + (idx / (ticks - 1)) * Math.PI;
              const x1 = 110 + Math.cos(angle) * 74;
              const y1 = 102 + Math.sin(angle) * 74;
              const x2 = 110 + Math.cos(angle) * 92;
              const y2 = 102 + Math.sin(angle) * 92;
              const isFilled = idx < filledTicks;
              return (
                <line
                  key={idx}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={
                    isFilled ? "var(--task-ops)" : "rgba(255,255,255,0.14)"
                  }
                  strokeWidth={3.5}
                  strokeLinecap="round"
                />
              );
            })}
            <text
              x="110"
              y="84"
              textAnchor="middle"
              fill="currentColor"
              className="font-heading text-xs font-semibold"
            >
              {completedPct >= 70
                ? "Great Result"
                : total === 0
                  ? "Ready to Plan"
                  : "Keep Going"}
            </text>
            <text
              x="110"
              y="100"
              textAnchor="middle"
              fill="currentColor"
              opacity={0.55}
              className="text-[10px]"
            >
              {completed}/{total} tasks
            </text>
          </svg>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-1">
          <div>
            <p className="font-heading text-2xl font-bold tabular-nums">
              {completedPct}%
            </p>
            <p className="text-[11px] text-task-surface-fg/55">
              Completed Tasks
            </p>
          </div>
          <div>
            <p className="font-heading text-2xl font-bold tabular-nums">
              {unfulfilledPct}%
            </p>
            <p className="text-[11px] text-task-surface-fg/55">
              Unfulfilled Tasks
            </p>
          </div>
        </div>
      </div>

      {/* Card 2: Task Type Clustered Semantic Bubbles */}
      <div className="flex flex-col justify-between rounded-2xl border border-border/50 bg-task-surface p-4 text-task-surface-fg shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-heading text-sm font-semibold">Task Type</h3>
          <span className="text-[11px] text-task-surface-fg/55">
            By Color
          </span>
        </div>

        <div className="relative my-2 flex h-24 items-center justify-center">
          {/* Primary largest bubble */}
          {top3[0] && (
            <div
              title={`${top3[0].label}: ${top3[0].meaning}`}
              className={`z-10 flex size-22 flex-col items-center justify-center rounded-full shadow-md ${top3[0].cardClass}`}
            >
              <span className="font-heading text-lg font-bold tabular-nums">
                {top3[0].pct}%
              </span>
            </div>
          )}
          {/* Secondary bubble overlapping right */}
          {top3[1] && (
            <div
              title={`${top3[1].label}: ${top3[1].meaning}`}
              className={`-ms-3 -mt-6 flex size-15 flex-col items-center justify-center rounded-full border-2 border-task-surface shadow-sm ${top3[1].cardClass}`}
            >
              <span className="font-heading text-xs font-bold tabular-nums">
                {top3[1].pct}%
              </span>
            </div>
          )}
          {/* Tertiary bubble overlapping bottom-left */}
          {top3[2] && (
            <div
              title={`${top3[2].label}: ${top3[2].meaning}`}
              className={`-ms-26 mt-10 flex size-12 flex-col items-center justify-center rounded-full border-2 border-task-surface shadow-sm ${top3[2].cardClass}`}
            >
              <span className="font-heading text-[11px] font-bold tabular-nums">
                {top3[2].pct}%
              </span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2 pt-1 tabular-nums">
          {top3.map((cat) => (
            <div key={cat.key} className="min-w-0">
              <p className="font-heading text-lg font-bold">{cat.count}</p>
              <p className="flex items-center gap-1 truncate text-[10px] text-task-surface-fg/60">
                <span
                  aria-hidden="true"
                  className={`inline-block size-1.5 shrink-0 rounded-full ${cat.dotClass}`}
                />
                <span className="truncate">{cat.label}</span>
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Card 3: Your Activity Vertical Bars with Highlighted Peak */}
      <div className="flex flex-col justify-between rounded-2xl border border-border/50 bg-task-surface p-4 text-task-surface-fg shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="font-heading text-sm font-semibold">Your Activity</h3>
            <p className="text-[10px] text-task-surface-fg/55 tabular-nums">
              Selected Week: {dailyActivity.reduce((a, d) => a + d.total, 0)} Tasks
            </p>
          </div>
          {weekClosed > 0 && (
            <span className="rounded-lg bg-card px-2 py-0.5 text-[10px] font-bold text-foreground tabular-nums">
              +{weekClosed} closed
            </span>
          )}
        </div>

        <div className="mt-3 flex h-28 items-end justify-between gap-2 px-1">
          {dailyActivity.map((day, idx) => {
            const totalH = Math.max(
              14,
              Math.round((day.total / maxDayTotal) * 100),
            );
            const doneH =
              day.total > 0 ? Math.round((day.done / day.total) * totalH) : 0;
            const isPeak = idx === peakIdx && day.total > 0;
            return (
              <div
                key={day.key}
                className="flex flex-1 flex-col items-center gap-1.5"
                title={`${day.label}: ${day.done}/${day.total} done`}
              >
                <div className="relative flex h-22 w-full max-w-5 items-end justify-center overflow-hidden rounded-t-md bg-white/[0.08]">
                  <div
                    className={`w-full rounded-t-md transition-[height] duration-200 ${
                      isPeak ? "bg-task-build" : "bg-white/25"
                    }`}
                    style={{ height: `${totalH}%` }}
                  />
                  {doneH > 0 && (
                    <div
                      className="absolute bottom-0 w-full rounded-t-md bg-task-urgent/85 transition-[height] duration-200"
                      style={{ height: `${doneH}%` }}
                    />
                  )}
                </div>
                <span className="text-[10px] text-task-surface-fg/55">
                  {day.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
