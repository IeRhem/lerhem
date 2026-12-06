"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  IconCheck,
  IconPlus,
  IconTargetArrow,
  IconTrash,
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

const PERIOD_TABS = [
  { id: "WEEKLY", label: "Weekly Plans" },
  { id: "MONTHLY", label: "Monthly Plans" },
  { id: "YEARLY", label: "Yearly Plans" },
] as const;

function defaultPeriodDates(period: "WEEKLY" | "MONTHLY" | "YEARLY"): {
  start: string;
  end: string;
} {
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

export default function PlansWorkspace({
  plans,
  onSelectPlanFilter,
}: PlansWorkspaceProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [period, setPeriod] = useState<"WEEKLY" | "MONTHLY" | "YEARLY">("WEEKLY");
  const [showForm, setShowForm] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const initialDates = defaultPeriodDates("WEEKLY");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("BUILD");
  const [parentId, setParentId] = useState("");
  const [periodStart, setPeriodStart] = useState(initialDates.start);
  const [periodEnd, setPeriodEnd] = useState(initialDates.end);

  const filteredPlans = plans.filter((p) => p.period_type === period);
  const parentCandidates = plans.filter((p) =>
    period === "WEEKLY"
      ? p.period_type === "MONTHLY"
      : period === "MONTHLY"
        ? p.period_type === "YEARLY"
        : false,
  );

  function handlePeriodChange(next: "WEEKLY" | "MONTHLY" | "YEARLY") {
    setPeriod(next);
    const d = defaultPeriodDates(next);
    setPeriodStart(d.start);
    setPeriodEnd(d.end);
    setParentId("");
  }

  function handleCreatePlan(e: React.FormEvent) {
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
        setShowForm(false);
        router.refresh();
      } else {
        setFeedback(res.message);
      }
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Planning horizon"
          className="inline-flex rounded-xl border border-border bg-muted/60 p-1"
        >
          {PERIOD_TABS.map((tab) => {
            const active = period === tab.id;
            const count = plans.filter((p) => p.period_type === tab.id).length;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handlePeriodChange(tab.id)}
                className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.label} ({count})
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setShowForm((prev) => !prev)}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-foreground px-3.5 py-2 text-xs font-semibold text-background hover:bg-foreground/90"
        >
          <IconPlus size={14} stroke={2} aria-hidden="true" />
          <span>New {period.toLowerCase()} plan</span>
        </button>
      </div>

      {feedback && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-2.5 text-xs text-destructive">
          {feedback}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleCreatePlan}
          className="grid grid-cols-1 gap-3 rounded-2xl border border-border bg-card p-5 shadow-xs sm:grid-cols-2"
        >
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium text-foreground">
              Goal Title
            </label>
            <input
              type="text"
              required
              placeholder={
                period === "WEEKLY"
                  ? "e.g. Ship mobile API & complete 2 client sprints"
                  : period === "MONTHLY"
                    ? "e.g. Close 3 retainer contracts & launch v2 portal"
                    : "e.g. Build recurring agency OS & mobile companion app"
              }
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl border border-input bg-background px-3.5 py-2 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium text-foreground">
              Key Outcomes / Notes
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What does winning this period look like?"
              className="w-full rounded-xl border border-input bg-background px-3.5 py-2 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-foreground">
              Category Color
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground"
            >
              {CATEGORY_LIST.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label} — {c.meaning}
                </option>
              ))}
            </select>
          </div>

          {parentCandidates.length > 0 && (
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">
                Aligns with {period === "WEEKLY" ? "Monthly" : "Yearly"} Plan
              </label>
              <select
                value={parentId}
                onChange={(e) => setParentId(e.target.value)}
                className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground"
              >
                <option value="">Standalone goal</option>
                {parentCandidates.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-foreground">
              Start Date
            </label>
            <input
              type="date"
              required
              value={periodStart}
              onChange={(e) => setPeriodStart(e.target.value)}
              className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground tabular-nums"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-foreground">
              End Date
            </label>
            <input
              type="date"
              required
              value={periodEnd}
              onChange={(e) => setPeriodEnd(e.target.value)}
              className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground tabular-nums"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-1 sm:col-span-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="cursor-pointer rounded-xl border border-border px-3.5 py-2 text-xs font-medium text-muted-foreground hover:bg-muted"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="cursor-pointer rounded-xl bg-foreground px-4 py-2 text-xs font-semibold text-background hover:bg-foreground/90 disabled:opacity-50"
            >
              Save Plan
            </button>
          </div>
        </form>
      )}

      {filteredPlans.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center">
          <IconTargetArrow
            size={24}
            stroke={1.75}
            className="mx-auto text-muted-foreground"
            aria-hidden="true"
          />
          <p className="mt-2 font-heading text-sm font-semibold text-foreground">
            No {period.toLowerCase()} plans yet
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Create a {period.toLowerCase()} goal and link daily time-blocked
            tasks to track progress automatically.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredPlans.map((plan) => {
            const cat = getCategoryMeta(plan.category);
            const pct = plan.progress_percent ?? 0;
            const isCompleted = plan.status === "COMPLETED";
            return (
              <div
                key={plan.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-5 shadow-xs"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-lg px-2.5 py-0.5 text-[11px] font-semibold ${cat.cardClass}`}
                      >
                        {cat.label}
                      </span>
                      <span className="text-[11px] text-muted-foreground tabular-nums">
                        {plan.period_start} → {plan.period_end}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          startTransition(async () => {
                            const res = await updatePlanAction(plan.id, {
                              status: isCompleted ? "ACTIVE" : "COMPLETED",
                            });
                            if (res.ok) router.refresh();
                          })
                        }
                        title={
                          isCompleted ? "Mark active" : "Mark plan completed"
                        }
                        className="cursor-pointer rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        <IconCheck size={14} stroke={2} aria-hidden="true" />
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
                        aria-label={`Delete plan ${plan.title}`}
                        className="cursor-pointer rounded-lg p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      >
                        <IconTrash size={14} stroke={1.75} aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div>
                    <h3
                      className={`font-heading text-base font-bold ${
                        isCompleted
                          ? "text-muted-foreground line-through"
                          : "text-foreground"
                      }`}
                    >
                      {plan.title}
                    </h3>
                    {plan.parent_title && (
                      <p className="mt-0.5 text-[11px] text-secondary">
                        Aligns with: {plan.parent_title}
                      </p>
                    )}
                    {plan.description && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        {plan.description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-2 border-t border-border/70 pt-3">
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className="text-muted-foreground">
                      {plan.tasks_done ?? 0}/{plan.tasks_total ?? 0} linked
                      tasks done
                    </span>
                    <span className="font-semibold text-foreground">{pct}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full transition-[width] duration-200"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: cat.cssVar,
                      }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectPlanFilter(plan.id)}
                    className="cursor-pointer text-[11px] font-semibold text-secondary hover:underline"
                  >
                    View linked tasks →
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
