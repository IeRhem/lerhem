"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  IconArrowRight,
  IconCheck,
  IconGitBranch,
  IconMinus,
  IconPlus,
  IconTargetArrow,
  IconTrash,
  IconX,
} from "@tabler/icons-react";
import type { PlanGoalOut } from "@lerhem/api-client";
import {
  createPlanAction,
  deletePlanAction,
  updatePlanAction,
} from "@/app/actions/tasks";
import {
  CATEGORY_LIST,
  getCategoryMeta,
  getWeekStart,
  toDateKey,
} from "./taskTheme";

interface PlansWorkspaceProps {
  plans: PlanGoalOut[];
  onSelectPlanFilter: (planId: string) => void;
}

type Horizon = "YEARLY" | "MONTHLY" | "WEEKLY";

interface PositionedGoalNode {
  plan: PlanGoalOut;
  col: number; // 0 = YEARLY, 1 = MONTHLY, 2 = WEEKLY
  x: number;
  y: number;
}

const NODE_W = 280;
const NODE_H = 164;
const COL_GAP = 112;
const ROW_GAP = 26;
const PAD_X = 36;
const PAD_TOP = 64;
const PAD_BOTTOM = 44;

function defaultPeriodDates(period: Horizon): { start: string; end: string } {
  const now = new Date();
  if (period === "WEEKLY") {
    const start = getWeekStart(now);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    return { start: toDateKey(start), end: toDateKey(end) };
  }
  if (period === "MONTHLY") {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return { start: toDateKey(start), end: toDateKey(end) };
  }
  const start = new Date(now.getFullYear(), 0, 1);
  const end = new Date(now.getFullYear(), 11, 31);
  return { start: toDateKey(start), end: toDateKey(end) };
}

function horizonLabel(period: string): string {
  switch (period) {
    case "YEARLY":
      return "Yearly Goal";
    case "MONTHLY":
      return "Monthly Plan";
    default:
      return "Weekly Plan";
  }
}

export default function PlansWorkspace({
  plans,
  onSelectPlanFilter,
}: PlansWorkspaceProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [zoom, setZoom] = useState(1);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Composer dock state
  const [composerOpen, setComposerOpen] = useState(false);
  const [period, setPeriod] = useState<Horizon>("YEARLY");
  const [parentId, setParentId] = useState<string>("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("BUILD");
  const initialDates = defaultPeriodDates("YEARLY");
  const [periodStart, setPeriodStart] = useState(initialDates.start);
  const [periodEnd, setPeriodEnd] = useState(initialDates.end);

  function openComposer(nextPeriod: Horizon, presetParentId = "") {
    setPeriod(nextPeriod);
    setParentId(presetParentId);
    const dates = defaultPeriodDates(nextPeriod);
    setPeriodStart(dates.start);
    setPeriodEnd(dates.end);
    setFeedback(null);
    setComposerOpen(true);
  }

  const parentCandidates = useMemo(() => {
    if (period === "MONTHLY") {
      return plans.filter((p) => p.period_type === "YEARLY");
    }
    if (period === "WEEKLY") {
      return plans.filter(
        (p) => p.period_type === "MONTHLY" || p.period_type === "YEARLY",
      );
    }
    return [];
  }, [plans, period]);

  // Build 3-column DAG layout: Year (col 0) -> Month (col 1) -> Week (col 2)
  const { nodes, edges, canvasW, canvasH, counts } = useMemo(() => {
    const yearly = plans.filter((p) => p.period_type === "YEARLY");
    const monthly = plans.filter((p) => p.period_type === "MONTHLY");
    const weekly = plans.filter((p) => p.period_type === "WEEKLY");

    // Sort children by parent order so connector curves stay tidy and avoid crossings
    const yearOrder = new Map(yearly.map((p, i) => [p.id, i]));
    const sortedMonthly = [...monthly].sort(
      (a, b) =>
        (yearOrder.get(a.parent_id ?? "") ?? 999) -
        (yearOrder.get(b.parent_id ?? "") ?? 999),
    );
    const monthOrder = new Map(sortedMonthly.map((p, i) => [p.id, i]));
    const sortedWeekly = [...weekly].sort(
      (a, b) =>
        (monthOrder.get(a.parent_id ?? "") ?? 999) -
        (monthOrder.get(b.parent_id ?? "") ?? 999),
    );

    const columns = [yearly, sortedMonthly, sortedWeekly];
    const maxRows = Math.max(1, ...columns.map((c) => c.length));
    const totalH = Math.max(
      460,
      PAD_TOP + PAD_BOTTOM + maxRows * NODE_H + (maxRows - 1) * ROW_GAP,
    );
    const totalW = PAD_X * 2 + 3 * NODE_W + 2 * COL_GAP;

    const positioned: PositionedGoalNode[] = [];
    const byId = new Map<string, PositionedGoalNode>();

    columns.forEach((colItems, colIdx) => {
      const colH =
        colItems.length * NODE_H + Math.max(0, colItems.length - 1) * ROW_GAP;
      const startY = Math.max(
        PAD_TOP,
        Math.round(PAD_TOP + (totalH - PAD_TOP - PAD_BOTTOM - colH) / 2),
      );
      colItems.forEach((plan, rowIdx) => {
        const node: PositionedGoalNode = {
          plan,
          col: colIdx,
          x: PAD_X + colIdx * (NODE_W + COL_GAP),
          y: startY + rowIdx * (NODE_H + ROW_GAP),
        };
        positioned.push(node);
        byId.set(plan.id, node);
      });
    });

    const edgeList: { from: PositionedGoalNode; to: PositionedGoalNode }[] = [];
    for (const node of positioned) {
      if (node.plan.parent_id && byId.has(node.plan.parent_id)) {
        const from = byId.get(node.plan.parent_id)!;
        if (from.col < node.col) {
          edgeList.push({ from, to: node });
        }
      }
    }

    return {
      nodes: positioned,
      edges: edgeList,
      canvasW: totalW,
      canvasH: totalH,
      counts: {
        yearly: yearly.length,
        monthly: monthly.length,
        weekly: weekly.length,
      },
    };
  }, [plans]);

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await createPlanAction({
        title: title.trim(),
        description: description.trim(),
        period_type: period,
        period_start: periodStart,
        period_end: periodEnd,
        category,
        parent_id: parentId || null,
      });
      if (res.ok) {
        setTitle("");
        setDescription("");
        setParentId("");
        setComposerOpen(false);
        router.refresh();
      } else {
        setFeedback(res.message);
      }
    });
  }

  return (
    <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-task-surface text-task-surface-fg shadow-xl">
      {/* Top Workflow Bar (Reference Image Style) */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1 text-xs font-semibold">
            <IconTargetArrow size={14} stroke={2} aria-hidden="true" />
            <span>Goals Workflow</span>
          </span>
          <span className="text-xs text-task-surface-fg/60 tabular-nums">
            {counts.yearly} Yearly → {counts.monthly} Monthly → {counts.weekly}{" "}
            Weekly
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Zoom Controls */}
          <div className="inline-flex items-center rounded-lg border border-white/15 bg-white/5 p-0.5 text-[11px] tabular-nums">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.75, +(z - 0.1).toFixed(2)))}
              aria-label="Zoom out"
              className="flex size-6 cursor-pointer items-center justify-center rounded hover:bg-white/10"
            >
              <IconMinus size={12} stroke={2} aria-hidden="true" />
            </button>
            <span className="px-2 text-task-surface-fg/75">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.25, +(z + 0.1).toFixed(2)))}
              aria-label="Zoom in"
              className="flex size-6 cursor-pointer items-center justify-center rounded hover:bg-white/10"
            >
              <IconPlus size={12} stroke={2} aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => openComposer("YEARLY")}
            className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-semibold text-task-surface-fg hover:bg-white/20"
          >
            <IconPlus size={13} stroke={2} aria-hidden="true" />
            <span>Yearly Goal</span>
          </button>
          <button
            type="button"
            onClick={() => openComposer("MONTHLY")}
            className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-semibold text-task-surface-fg hover:bg-white/20"
          >
            <IconPlus size={13} stroke={2} aria-hidden="true" />
            <span>Monthly Plan</span>
          </button>
          <button
            type="button"
            onClick={() => openComposer("WEEKLY")}
            className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90"
          >
            <IconPlus size={13} stroke={2} aria-hidden="true" />
            <span>Weekly Plan</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div className="border-b border-destructive/30 bg-destructive/15 px-5 py-2 text-xs text-destructive">
          {feedback}
        </div>
      )}

      {/* Dark Dotted Node-Graph Canvas */}
      <div
        className="relative min-h-[30rem] overflow-auto"
        style={{
          backgroundImage:
            "radial-gradient(color-mix(in oklch, var(--task-surface-fg) 16%, transparent) 1px, transparent 1px)",
          backgroundSize: "22px 22px",
        }}
      >
        {nodes.length === 0 ? (
          <div className="flex min-h-[30rem] flex-col items-center justify-center gap-3 p-10 text-center">
            <span className="flex size-12 items-center justify-center rounded-2xl border border-white/15 bg-white/5">
              <IconGitBranch size={22} stroke={1.75} aria-hidden="true" />
            </span>
            <h2 className="font-heading text-lg font-bold">
              Map your Yearly Goals into Monthly &amp; Weekly Plans
            </h2>
            <p className="max-w-md text-xs text-task-surface-fg/65">
              Start with a Yearly Goal on the left, then branch Monthly and
              Weekly Plans connected to it. Link daily time-blocked tasks to
              track progress automatically.
            </p>
            <button
              type="button"
              onClick={() => openComposer("YEARLY")}
              className="mt-1 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90"
            >
              <IconPlus size={14} stroke={2} aria-hidden="true" />
              <span>Create First Yearly Goal</span>
            </button>
          </div>
        ) : (
          <div
            style={{
              width: `${canvasW * zoom}px`,
              height: `${canvasH * zoom}px`,
            }}
          >
            <div
              className="relative origin-top-left"
              style={{
                width: `${canvasW}px`,
                height: `${canvasH}px`,
                transform: `scale(${zoom})`,
              }}
            >
              {/* Stage Column Headers */}
              {[
                { col: 0, label: "01 · YEARLY GOALS", count: counts.yearly },
                { col: 1, label: "02 · MONTHLY PLANS", count: counts.monthly },
                { col: 2, label: "03 · WEEKLY PLANS", count: counts.weekly },
              ].map((hdr) => (
                <div
                  key={hdr.col}
                  style={{
                    left: `${PAD_X + hdr.col * (NODE_W + COL_GAP)}px`,
                    top: "20px",
                    width: `${NODE_W}px`,
                  }}
                  className="absolute flex items-center justify-between text-[11px] font-semibold tracking-wider text-task-surface-fg/55 uppercase"
                >
                  <span>{hdr.label}</span>
                  <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-task-surface-fg tabular-nums">
                    {hdr.count}
                  </span>
                </div>
              ))}

              {/* SVG Cubic Bezier Connectors (Year -> Month -> Week) */}
              <svg
                width={canvasW}
                height={canvasH}
                className="pointer-events-none absolute inset-0"
                aria-hidden="true"
              >
                {edges.map(({ from, to }) => {
                  const x1 = from.x + NODE_W;
                  const y1 = from.y + NODE_H / 2;
                  const x2 = to.x;
                  const y2 = to.y + NODE_H / 2;
                  const dx = Math.max(52, (x2 - x1) * 0.5);
                  const d = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
                  const strokeColor =
                    to.plan.status === "COMPLETED"
                      ? "var(--task-ops)"
                      : getCategoryMeta(to.plan.category).cssVar;
                  return (
                    <g key={`${from.plan.id}->${to.plan.id}`}>
                      <path
                        d={d}
                        fill="none"
                        stroke={strokeColor}
                        strokeOpacity={0.7}
                        strokeWidth={2}
                      />
                      <circle cx={x1} cy={y1} r={4.5} fill={strokeColor} />
                      <circle cx={x2} cy={y2} r={4.5} fill={strokeColor} />
                    </g>
                  );
                })}
              </svg>

              {/* Goal / Plan Nodes */}
              {nodes.map(({ plan, x, y }) => {
                const cat = getCategoryMeta(plan.category);
                const pct = plan.progress_percent ?? 0;
                const isDone = plan.status === "COMPLETED";
                const nextHorizon: Horizon | null =
                  plan.period_type === "YEARLY"
                    ? "MONTHLY"
                    : plan.period_type === "MONTHLY"
                      ? "WEEKLY"
                      : null;

                return (
                  <div
                    key={plan.id}
                    style={{
                      left: `${x}px`,
                      top: `${y}px`,
                      width: `${NODE_W}px`,
                      minHeight: `${NODE_H}px`,
                    }}
                    className={`absolute flex flex-col justify-between rounded-2xl border p-4 shadow-xl backdrop-blur-md transition-colors ${
                      isDone
                        ? "border-task-ops/45 bg-task-ops/10"
                        : "border-white/15 bg-white/[0.06] hover:border-white/30"
                    }`}
                  >
                    {/* Node Header */}
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-task-surface-fg/85">
                        <span
                          className="size-2.5 rounded-full"
                          style={{ backgroundColor: cat.cssVar }}
                        />
                        <span>{horizonLabel(plan.period_type)}</span>
                      </span>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() =>
                            startTransition(async () => {
                              const res = await updatePlanAction(plan.id, {
                                status: isDone ? "ACTIVE" : "COMPLETED",
                              });
                              if (res.ok) router.refresh();
                            })
                          }
                          title={isDone ? "Reopen goal" : "Mark completed"}
                          className="cursor-pointer rounded-md p-1 text-task-surface-fg/65 hover:bg-white/10 hover:text-task-surface-fg"
                        >
                          <IconCheck size={13} stroke={2.25} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() =>
                            startTransition(async () => {
                              const res = await deletePlanAction(plan.id);
                              if (res.ok) router.refresh();
                            })
                          }
                          aria-label={`Delete ${plan.title}`}
                          className="cursor-pointer rounded-md p-1 text-task-surface-fg/55 hover:bg-destructive/20 hover:text-destructive"
                        >
                          <IconTrash size={13} stroke={1.75} aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    {/* Title & Dates */}
                    <div className="my-2">
                      <h3
                        className={`line-clamp-2 font-heading text-sm font-bold leading-snug ${
                          isDone
                            ? "text-task-surface-fg/55 line-through"
                            : "text-task-surface-fg"
                        }`}
                      >
                        {plan.title}
                      </h3>
                      <p className="mt-0.5 text-[10px] text-task-surface-fg/55 tabular-nums">
                        {plan.period_start} → {plan.period_end}
                      </p>
                    </div>

                    {/* Progress & Actions */}
                    <div className="space-y-2 border-t border-white/10 pt-2.5">
                      <div className="flex items-center gap-2 text-[10px] tabular-nums">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                          <div
                            className="h-full rounded-full transition-[width] duration-200"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: cat.cssVar,
                            }}
                          />
                        </div>
                        <span className="font-semibold text-task-surface-fg/80">
                          {plan.tasks_done ?? 0}/{plan.tasks_total ?? 0} ({pct}%)
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-[10px]">
                        {nextHorizon ? (
                          <button
                            type="button"
                            onClick={() => openComposer(nextHorizon, plan.id)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-white/10 px-2 py-1 font-semibold text-task-surface-fg hover:bg-white/20"
                          >
                            <IconPlus size={11} stroke={2} aria-hidden="true" />
                            <span>
                              Add {nextHorizon === "MONTHLY" ? "Monthly" : "Weekly"} Plan
                            </span>
                          </button>
                        ) : (
                          <span className="text-task-surface-fg/50">
                            Execution level
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() => onSelectPlanFilter(plan.id)}
                          className="inline-flex cursor-pointer items-center gap-1 font-semibold text-primary hover:underline"
                        >
                          <span>Tasks</span>
                          <IconArrowRight size={11} stroke={2} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Floating Bottom Composer Dock */}
      {composerOpen && (
        <form
          onSubmit={handleCreate}
          className="border-t border-white/15 bg-black/45 px-5 py-4 backdrop-blur-md"
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-task-surface-fg">
              New {horizonLabel(period)}
            </p>
            <button
              type="button"
              onClick={() => setComposerOpen(false)}
              aria-label="Close composer"
              className="cursor-pointer rounded-md p-1 text-task-surface-fg/65 hover:bg-white/10 hover:text-task-surface-fg"
            >
              <IconX size={14} stroke={2} aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
            <input
              type="text"
              required
              placeholder={`Enter ${horizonLabel(period).toLowerCase()} title…`}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs text-task-surface-fg placeholder:text-task-surface-fg/45 sm:col-span-2"
            />

            <select
              aria-label="Category color"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-xl border border-white/15 bg-white/5 px-2.5 py-2 text-xs text-task-surface-fg"
            >
              {CATEGORY_LIST.map((c) => (
                <option key={c.key} value={c.key} className="bg-card text-foreground">
                  {c.label}
                </option>
              ))}
            </select>

            {parentCandidates.length > 0 ? (
              <select
                aria-label="Parent goal"
                value={parentId}
                onChange={(e) => setParentId(e.target.value)}
                className="rounded-xl border border-white/15 bg-white/5 px-2.5 py-2 text-xs text-task-surface-fg"
              >
                <option value="" className="bg-card text-foreground">
                  No parent link
                </option>
                {parentCandidates.map((p) => (
                  <option key={p.id} value={p.id} className="bg-card text-foreground">
                    [{p.period_type}] {p.title}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                placeholder="Notes (optional)"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs text-task-surface-fg placeholder:text-task-surface-fg/45"
              />
            )}

            <div className="flex items-center gap-1.5">
              <input
                type="date"
                required
                aria-label="Start date"
                value={periodStart}
                onChange={(e) => setPeriodStart(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-white/5 px-2 py-2 text-[11px] text-task-surface-fg tabular-nums"
              />
              <input
                type="date"
                required
                aria-label="End date"
                value={periodEnd}
                onChange={(e) => setPeriodEnd(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-white/5 px-2 py-2 text-[11px] text-task-surface-fg tabular-nums"
              />
            </div>

            <button
              type="submit"
              disabled={isPending || !title.trim()}
              className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
            >
              <IconPlus size={14} stroke={2} aria-hidden="true" />
              <span>Save Node</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
