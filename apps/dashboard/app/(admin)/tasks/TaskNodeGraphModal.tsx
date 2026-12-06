"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  IconCheck,
  IconClock,
  IconEye,
  IconEyeOff,
  IconGitBranch,
  IconPlus,
  IconTrash,
  IconX,
} from "@tabler/icons-react";
import type { SubtaskOut, TaskDetailOut } from "@lerhem/api-client";
import {
  createSubtaskAction,
  deleteBoardTaskAction,
  deleteSubtaskAction,
  updateSubtaskAction,
  updateTaskFullAction,
} from "@/app/actions/tasks";
import {
  CATEGORY_LIST,
  formatDuration,
  formatTimeRange,
  getCategoryMeta,
} from "./taskTheme";

interface TaskNodeGraphModalProps {
  task: TaskDetailOut | null;
  onClose: () => void;
}

interface PositionedNode {
  id: string;
  isRoot: boolean;
  subtask?: SubtaskOut;
  col: number;
  row: number;
  x: number;
  y: number;
}

const NODE_W = 248;
const NODE_H = 126;
const COL_GAP = 104;
const ROW_GAP = 28;
const PAD_X = 36;
const PAD_Y = 36;

const STATUS_CYCLE: Record<string, string> = {
  BACKLOG: "IN_PROGRESS",
  IN_PROGRESS: "IN_REVIEW",
  IN_REVIEW: "DONE",
  DONE: "BACKLOG",
};

function statusDotColor(status: string): string {
  switch (status) {
    case "DONE":
      return "var(--task-ops)";
    case "IN_PROGRESS":
      return "var(--task-learning)";
    case "IN_REVIEW":
      return "var(--task-design)";
    default:
      return "var(--muted-foreground)";
  }
}

export default function TaskNodeGraphModal({
  task,
  onClose,
}: TaskNodeGraphModalProps) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<string | null>(null);

  // Add subtask form state
  const [newSubTitle, setNewSubTitle] = useState("");
  const [newSubNotes, setNewSubNotes] = useState("");
  const [newSubDuration, setNewSubDuration] = useState("30");
  const [newSubParentId, setNewSubParentId] = useState<string>("");
  const [trackedTaskId, setTrackedTaskId] = useState<string | null>(
    task?.id ?? null,
  );

  if ((task?.id ?? null) !== trackedTaskId) {
    setTrackedTaskId(task?.id ?? null);
    setNewSubParentId("");
    setFeedback(null);
  }

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (task && !dialog.open) {
      dialog.showModal();
    } else if (!task && dialog.open) {
      dialog.close();
    }
  }, [task]);

  // Topological layout: Root at col 0, each subtask at depth(depends_on) + 1
  const { nodes, edges, canvasW, canvasH } = useMemo(() => {
    if (!task) {
      return { nodes: [] as PositionedNode[], edges: [] as { from: PositionedNode; to: PositionedNode }[], canvasW: 860, canvasH: 420 };
    }
    const subtasks = task.subtasks ?? [];
    const byId = new Map(subtasks.map((st) => [st.id, st]));

    const depthMemo = new Map<string, number>();
    const getDepth = (id: string, visiting = new Set<string>()): number => {
      if (depthMemo.has(id)) return depthMemo.get(id)!;
      if (visiting.has(id)) return 1;
      visiting.add(id);
      const st = byId.get(id);
      if (!st || !st.depends_on_id || !byId.has(st.depends_on_id)) {
        depthMemo.set(id, 1);
        return 1;
      }
      const d = getDepth(st.depends_on_id, visiting) + 1;
      depthMemo.set(id, d);
      return d;
    };

    const colBuckets = new Map<number, SubtaskOut[]>();
    for (const st of subtasks) {
      const col = getDepth(st.id);
      const list = colBuckets.get(col) ?? [];
      list.push(st);
      colBuckets.set(col, list);
    }

    const maxRows = Math.max(
      1,
      ...Array.from(colBuckets.values()).map((arr) => arr.length),
    );
    const totalCols = Math.max(2, ...Array.from(colBuckets.keys(), (c) => c + 1));

    const totalH = Math.max(
      360,
      PAD_Y * 2 + maxRows * NODE_H + (maxRows - 1) * ROW_GAP,
    );
    const totalW = Math.max(
      760,
      PAD_X * 2 + totalCols * NODE_W + (totalCols - 1) * COL_GAP,
    );

    const positioned: PositionedNode[] = [];
    const rootNode: PositionedNode = {
      id: "root",
      isRoot: true,
      col: 0,
      row: 0,
      x: PAD_X,
      y: Math.round((totalH - NODE_H) / 2),
    };
    positioned.push(rootNode);

    const nodeMap = new Map<string, PositionedNode>();
    nodeMap.set("root", rootNode);

    for (const [col, list] of colBuckets.entries()) {
      const colHeight = list.length * NODE_H + (list.length - 1) * ROW_GAP;
      const startY = Math.round((totalH - colHeight) / 2);
      list.forEach((st, idx) => {
        const node: PositionedNode = {
          id: st.id,
          isRoot: false,
          subtask: st,
          col,
          row: idx,
          x: PAD_X + col * (NODE_W + COL_GAP),
          y: startY + idx * (NODE_H + ROW_GAP),
        };
        positioned.push(node);
        nodeMap.set(st.id, node);
      });
    }

    const edgeList: { from: PositionedNode; to: PositionedNode }[] = [];
    for (const node of positioned) {
      if (node.isRoot || !node.subtask) continue;
      const parentKey =
        node.subtask.depends_on_id && nodeMap.has(node.subtask.depends_on_id)
          ? node.subtask.depends_on_id
          : "root";
      const fromNode = nodeMap.get(parentKey);
      if (fromNode) {
        edgeList.push({ from: fromNode, to: node });
      }
    }

    return {
      nodes: positioned,
      edges: edgeList,
      canvasW: totalW,
      canvasH: totalH,
    };
  }, [task]);

  if (!task) return null;

  const cat = getCategoryMeta(task.category);
  const subtasks = task.subtasks ?? [];
  const doneCount = subtasks.filter((s) => s.status === "DONE").length;
  const pct =
    subtasks.length > 0
      ? Math.round((doneCount / subtasks.length) * 100)
      : task.status === "DONE"
        ? 100
        : 0;

  function handleAddSubtask(e: React.FormEvent) {
    e.preventDefault();
    if (!task || !newSubTitle.trim()) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await createSubtaskAction(task.id, {
        title: newSubTitle.trim(),
        notes: newSubNotes.trim(),
        duration_minutes: Math.max(5, Number(newSubDuration) || 30),
        depends_on_id: newSubParentId || null,
      });
      if (res.ok) {
        setNewSubTitle("");
        setNewSubNotes("");
        setNewSubDuration("30");
        setNewSubParentId("");
        router.refresh();
      } else {
        setFeedback(res.message);
      }
    });
  }

  function handleCycleSubtaskStatus(st: SubtaskOut) {
    setFeedback(null);
    const nextStatus = STATUS_CYCLE[st.status] ?? "DONE";
    startTransition(async () => {
      const res = await updateSubtaskAction(st.id, { status: nextStatus });
      if (res.ok) router.refresh();
      else setFeedback(res.message);
    });
  }

  function handleDeleteSubtask(subtaskId: string) {
    setFeedback(null);
    startTransition(async () => {
      const res = await deleteSubtaskAction(subtaskId);
      if (res.ok) router.refresh();
      else setFeedback(res.message);
    });
  }

  function handleUpdateTaskField(
    patch: Parameters<typeof updateTaskFullAction>[1],
  ) {
    if (!task) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await updateTaskFullAction(task.id, patch);
      if (res.ok) router.refresh();
      else setFeedback(res.message);
    });
  }

  function handleDeleteTask() {
    if (!task) return;
    startTransition(async () => {
      const res = await deleteBoardTaskAction(task.id);
      if (res.ok) {
        onClose();
        router.refresh();
      } else {
        setFeedback(res.message);
      }
    });
  }

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-label={`Task node graph: ${task.title}`}
      className="m-auto w-[min(96vw,74rem)] max-h-[92dvh] overflow-hidden rounded-2xl border border-border/60 bg-task-surface p-0 text-task-surface-fg shadow-2xl"
    >
      <div className="flex max-h-[92dvh] flex-col">
        {/* Top Workflow Toolbar */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <span
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold ${cat.cardClass}`}
            >
              <IconGitBranch size={13} stroke={2} aria-hidden="true" />
              {cat.label}
            </span>
            <div className="min-w-0">
              <h2 className="truncate font-heading text-base font-bold text-task-surface-fg">
                {task.title}
              </h2>
              <p className="flex flex-wrap items-center gap-2 text-[11px] text-task-surface-fg/65 tabular-nums">
                {task.scheduled_date && <span>{task.scheduled_date}</span>}
                <span>· {formatTimeRange(task.start_time, task.duration_minutes)}</span>
                {task.project_name && <span>· {task.project_name}</span>}
                {task.plan_goal_title && <span>· Plan: {task.plan_goal_title}</span>}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Task category"
              value={task.category}
              disabled={isPending}
              onChange={(e) => handleUpdateTaskField({ category: e.target.value })}
              className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs text-task-surface-fg focus-visible:outline-2 focus-visible:outline-ring"
            >
              {CATEGORY_LIST.map((c) => (
                <option key={c.key} value={c.key} className="text-foreground bg-card">
                  {c.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Task status"
              value={task.status}
              disabled={isPending}
              onChange={(e) => handleUpdateTaskField({ status: e.target.value })}
              className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs text-task-surface-fg focus-visible:outline-2 focus-visible:outline-ring"
            >
              <option value="BACKLOG" className="text-foreground bg-card">Backlog</option>
              <option value="IN_PROGRESS" className="text-foreground bg-card">In Progress</option>
              <option value="IN_REVIEW" className="text-foreground bg-card">In Review</option>
              <option value="DONE" className="text-foreground bg-card">Done</option>
            </select>

            {task.project_id && (
              <button
                type="button"
                disabled={isPending}
                onClick={() =>
                  handleUpdateTaskField({
                    is_client_visible: !task.is_client_visible,
                  })
                }
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-task-surface-fg hover:bg-white/10"
              >
                {task.is_client_visible ? (
                  <IconEye size={14} stroke={1.75} aria-hidden="true" />
                ) : (
                  <IconEyeOff size={14} stroke={1.75} aria-hidden="true" />
                )}
                <span>{task.is_client_visible ? "Client Visible" : "Internal"}</span>
              </button>
            )}

            <button
              type="button"
              disabled={isPending}
              onClick={handleDeleteTask}
              aria-label="Delete task"
              className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-white/15 bg-white/5 p-1.5 text-task-surface-fg/75 hover:bg-destructive/20 hover:text-destructive"
            >
              <IconTrash size={15} stroke={1.75} aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close node graph"
              className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-white/15 bg-white/10 p-1.5 text-task-surface-fg hover:bg-white/20"
            >
              <IconX size={16} stroke={1.75} aria-hidden="true" />
            </button>
          </div>
        </header>

        {feedback && (
          <div className="border-b border-destructive/30 bg-destructive/15 px-5 py-2 text-xs text-destructive">
            {feedback}
          </div>
        )}

        {/* Dotted Interactive Node Graph Canvas (Image 2 Style) */}
        <div
          className="relative flex-1 overflow-auto"
          style={{
            backgroundImage:
              "radial-gradient(color-mix(in oklch, var(--task-surface-fg) 16%, transparent) 1px, transparent 1px)",
            backgroundSize: "22px 22px",
          }}
        >
          <div
            className="relative"
            style={{ width: `${canvasW}px`, height: `${canvasH}px` }}
          >
            {/* SVG Cubic Bezier Connectors */}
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
                const dx = Math.max(48, (x2 - x1) * 0.5);
                const d = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
                const strokeColor =
                  to.subtask?.status === "DONE"
                    ? "var(--task-ops)"
                    : cat.cssVar;
                return (
                  <g key={`${from.id}->${to.id}`}>
                    <path
                      d={d}
                      fill="none"
                      stroke={strokeColor}
                      strokeOpacity={0.65}
                      strokeWidth={2}
                    />
                    <circle cx={x1} cy={y1} r={4} fill={strokeColor} />
                    <circle cx={x2} cy={y2} r={4} fill={strokeColor} />
                  </g>
                );
              })}
            </svg>

            {/* Nodes */}
            {nodes.map((node) => {
              if (node.isRoot) {
                return (
                  <div
                    key="root"
                    style={{
                      left: `${node.x}px`,
                      top: `${node.y}px`,
                      width: `${NODE_W}px`,
                      minHeight: `${NODE_H}px`,
                    }}
                    className="absolute flex flex-col justify-between rounded-2xl border border-white/20 bg-white/[0.06] p-3.5 shadow-lg backdrop-blur-md"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-task-surface-fg/80">
                        <span
                          className="size-2 rounded-full"
                          style={{ backgroundColor: cat.cssVar }}
                        />
                        Root Task
                      </span>
                      <span className="font-mono text-[11px] text-task-surface-fg/65 tabular-nums">
                        {pct}%
                      </span>
                    </div>

                    <div className="my-2">
                      <p className="line-clamp-2 text-sm font-semibold text-task-surface-fg">
                        {task.title}
                      </p>
                      {task.description && (
                        <p className="mt-0.5 line-clamp-1 text-[11px] text-task-surface-fg/60">
                          {task.description}
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full transition-[width] duration-200"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: cat.cssVar,
                          }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-task-surface-fg/60 tabular-nums">
                        <span>
                          {doneCount}/{subtasks.length} steps
                        </span>
                        <span>{formatDuration(task.duration_minutes)}</span>
                      </div>
                    </div>
                  </div>
                );
              }

              const st = node.subtask!;
              const isDone = st.status === "DONE";
              return (
                <div
                  key={st.id}
                  style={{
                    left: `${node.x}px`,
                    top: `${node.y}px`,
                    width: `${NODE_W}px`,
                    minHeight: `${NODE_H}px`,
                  }}
                  className={`absolute flex flex-col justify-between rounded-2xl border p-3.5 shadow-lg backdrop-blur-md transition-colors ${
                    isDone
                      ? "border-task-ops/45 bg-task-ops/10"
                      : "border-white/15 bg-white/[0.05] hover:border-white/30"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleCycleSubtaskStatus(st)}
                      title="Click to cycle status"
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-task-surface-fg hover:bg-white/20"
                    >
                      <span
                        className="size-2 rounded-full"
                        style={{ backgroundColor: statusDotColor(st.status) }}
                      />
                      <span>{st.status.replace("_", " ")}</span>
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setNewSubParentId(st.id)}
                        title="Branch a connected subtask from this node"
                        className="inline-flex cursor-pointer items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] text-task-surface-fg/70 hover:bg-white/10 hover:text-task-surface-fg"
                      >
                        <IconGitBranch size={11} stroke={1.75} aria-hidden="true" />
                        <span>Branch</span>
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleDeleteSubtask(st.id)}
                        aria-label={`Delete subtask ${st.title}`}
                        className="cursor-pointer rounded p-1 text-task-surface-fg/55 hover:bg-destructive/20 hover:text-destructive"
                      >
                        <IconTrash size={12} stroke={1.75} aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className="my-2">
                    <p
                      className={`line-clamp-2 text-xs font-semibold ${
                        isDone
                          ? "text-task-surface-fg/60 line-through"
                          : "text-task-surface-fg"
                      }`}
                    >
                      {st.title}
                    </p>
                    {st.notes && (
                      <p className="mt-0.5 line-clamp-1 text-[11px] text-task-surface-fg/55">
                        {st.notes}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between text-[10px] text-task-surface-fg/60 tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <IconClock size={11} stroke={1.75} aria-hidden="true" />
                      {formatDuration(st.duration_minutes)}
                    </span>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        startTransition(async () => {
                          const res = await updateSubtaskAction(st.id, {
                            status: isDone ? "BACKLOG" : "DONE",
                          });
                          if (res.ok) {
                            setFeedback(null);
                            router.refresh();
                          } else {
                            setFeedback(res.message);
                          }
                        })
                      }
                      className="inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium text-task-surface-fg/80 hover:bg-white/10"
                    >
                      <IconCheck size={11} stroke={2} aria-hidden="true" />
                      <span>{isDone ? "Reopen" : "Complete"}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom Dock: Add Connected Subtask Node */}
        <form
          onSubmit={handleAddSubtask}
          className="flex flex-wrap items-center gap-2.5 border-t border-white/10 bg-black/30 px-5 py-3.5"
        >
          <input
            type="text"
            required
            placeholder="Add a smaller task node…"
            value={newSubTitle}
            onChange={(e) => setNewSubTitle(e.target.value)}
            className="min-w-[12rem] flex-1 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs text-task-surface-fg placeholder:text-task-surface-fg/45 focus-visible:outline-2 focus-visible:outline-ring"
          />
          <input
            type="text"
            placeholder="Notes (optional)"
            value={newSubNotes}
            onChange={(e) => setNewSubNotes(e.target.value)}
            className="w-40 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs text-task-surface-fg placeholder:text-task-surface-fg/45 focus-visible:outline-2 focus-visible:outline-ring"
          />
          <select
            aria-label="Connect from node"
            value={newSubParentId}
            onChange={(e) => setNewSubParentId(e.target.value)}
            className="rounded-xl border border-white/15 bg-white/5 px-2.5 py-2 text-xs text-task-surface-fg focus-visible:outline-2 focus-visible:outline-ring"
          >
            <option value="" className="bg-card text-foreground">
              Connect from: Root Task
            </option>
            {subtasks.map((st) => (
              <option key={st.id} value={st.id} className="bg-card text-foreground">
                After: {st.title.slice(0, 32)}
              </option>
            ))}
          </select>
          <input
            type="number"
            min={5}
            max={480}
            step={5}
            aria-label="Duration in minutes"
            value={newSubDuration}
            onChange={(e) => setNewSubDuration(e.target.value)}
            className="w-20 rounded-xl border border-white/15 bg-white/5 px-2.5 py-2 text-xs text-task-surface-fg tabular-nums focus-visible:outline-2 focus-visible:outline-ring"
          />
          <button
            type="submit"
            disabled={isPending || !newSubTitle.trim()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            <IconPlus size={14} stroke={2} aria-hidden="true" />
            <span>Add Node</span>
          </button>
        </form>
      </div>
    </dialog>
  );
}
