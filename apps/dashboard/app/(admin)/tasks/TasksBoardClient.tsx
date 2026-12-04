"use client";

import { useActionState, useId, useMemo, useState, useTransition } from "react";
import {
  IconCalendar,
  IconEye,
  IconEyeOff,
  IconLayoutKanban,
  IconList,
  IconLock,
  IconPlus,
  IconSearch,
  IconTrash,
} from "@tabler/icons-react";
import type { AdminProjectOut, AdminTaskOut } from "@lerhem/api-client";
import { Button, Card, Input, ModalDialog, Textarea } from "@lerhem/ui";
import {
  createBoardTaskAction,
  deleteBoardTaskAction,
  moveTaskStatusAction,
  toggleTaskClientVisibilityAction,
  type TaskBoardActionResult,
} from "@/app/actions/tasks";
import { StatusBadge, type StatusTone } from "@/components/StatusBadge";
import SubmitButton from "@/components/SubmitButton";
import { formatStatusLabel } from "@/lib/formatters";

const COLUMNS = [
  { id: "BACKLOG", label: "Backlog" },
  { id: "IN_PROGRESS", label: "In Progress" },
  { id: "IN_REVIEW", label: "In Review" },
  { id: "DONE", label: "Done" },
] as const;

type ColumnId = (typeof COLUMNS)[number]["id"];

interface EnrichedTask {
  task: AdminTaskOut;
  projectId: string;
  projectName: string;
  organizationName: string;
  milestoneTitle: string;
}

function priorityTone(priority: string): StatusTone {
  switch (priority) {
    case "URGENT":
      return "destructive";
    case "HIGH":
      return "secondary";
    default:
      return "neutral";
  }
}

const initialCreateState: TaskBoardActionResult = { ok: false };

export default function TasksBoardClient({
  projects,
}: {
  projects: AdminProjectOut[];
}) {
  const searchId = useId();
  const [viewMode, setViewMode] = useState<"board" | "list">("board");
  const [query, setQuery] = useState("");
  const [projectFilter, setProjectFilter] = useState("ALL");
  const [visibilityFilter, setVisibilityFilter] = useState<
    "ALL" | "CLIENT" | "PRIVATE"
  >("ALL");
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedCreateProject, setSelectedCreateProject] = useState(
    projects[0]?.id ?? "",
  );
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDescription, setTaskDescription] = useState("");
  const [taskMilestoneId, setTaskMilestoneId] = useState("");
  const [taskStatus, setTaskStatus] = useState<ColumnId>("BACKLOG");
  const [taskPriority, setTaskPriority] = useState("MEDIUM");
  const [taskDueDate, setTaskDueDate] = useState("");
  const [taskInternalNotes, setTaskInternalNotes] = useState("");
  const [taskClientVisible, setTaskClientVisible] = useState(false);
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<ColumnId | null>(null);
  const [pending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState("");

  const [createState, createFormAction] = useActionState(
    async (prev: TaskBoardActionResult, formData: FormData) => {
      const res = await createBoardTaskAction(prev, formData);
      if (res.ok) {
        setTaskTitle("");
        setTaskDescription("");
        setTaskMilestoneId("");
        setTaskStatus("BACKLOG");
        setTaskPriority("MEDIUM");
        setTaskDueDate("");
        setTaskInternalNotes("");
        setTaskClientVisible(false);
      }
      return res;
    },
    initialCreateState,
  );

  const allTasks = useMemo<EnrichedTask[]>(() => {
    const items: EnrichedTask[] = [];
    for (const project of projects) {
      const msMap = new Map(project.milestones.map((m) => [m.id, m.title]));
      for (const task of project.tasks) {
        items.push({
          task,
          projectId: project.id,
          projectName: project.name,
          organizationName: project.organization_name,
          milestoneTitle: task.milestone_id
            ? msMap.get(task.milestone_id) ?? ""
            : "",
        });
      }
    }
    return items;
  }, [projects]);

  const filteredTasks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allTasks.filter((item) => {
      if (projectFilter !== "ALL" && item.projectId !== projectFilter) {
        return false;
      }
      if (visibilityFilter === "CLIENT" && !item.task.is_client_visible) {
        return false;
      }
      if (visibilityFilter === "PRIVATE" && item.task.is_client_visible) {
        return false;
      }
      if (!q) return true;
      return [
        item.task.title,
        item.task.description,
        item.projectName,
        item.organizationName,
        item.milestoneTitle,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [allTasks, projectFilter, visibilityFilter, query]);

  const tasksByColumn = useMemo(() => {
    const map: Record<ColumnId, EnrichedTask[]> = {
      BACKLOG: [],
      IN_PROGRESS: [],
      IN_REVIEW: [],
      DONE: [],
    };
    for (const item of filteredTasks) {
      const col = (
        COLUMNS.some((c) => c.id === item.task.status)
          ? item.task.status
          : "BACKLOG"
      ) as ColumnId;
      map[col].push(item);
    }
    return map;
  }, [filteredTasks]);

  const createProjectObj = useMemo(
    () => projects.find((p) => p.id === selectedCreateProject) ?? projects[0],
    [projects, selectedCreateProject],
  );

  function handleMove(taskId: string, nextStatus: ColumnId) {
    setErrorMsg("");
    startTransition(async () => {
      const res = await moveTaskStatusAction(taskId, nextStatus);
      if (!res.ok && res.message) setErrorMsg(res.message);
    });
  }

  function handleToggleVisibility(taskId: string, visible: boolean) {
    setErrorMsg("");
    startTransition(async () => {
      const res = await toggleTaskClientVisibilityAction(taskId, visible);
      if (!res.ok && res.message) setErrorMsg(res.message);
    });
  }

  function handleDelete(taskId: string) {
    setErrorMsg("");
    startTransition(async () => {
      const res = await deleteBoardTaskAction(taskId);
      if (!res.ok && res.message) setErrorMsg(res.message);
    });
  }

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-xl border border-border bg-card p-1 shadow-xs">
            <button
              type="button"
              onClick={() => setViewMode("board")}
              className={`inline-flex min-h-8 items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
                viewMode === "board"
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <IconLayoutKanban size={15} aria-hidden="true" />
              <span>Board</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`inline-flex min-h-8 items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
                viewMode === "list"
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <IconList size={15} aria-hidden="true" />
              <span>List</span>
            </button>
          </div>

          <div className="flex h-10 items-center gap-2 rounded-xl border border-border bg-card px-3 shadow-xs">
            <IconSearch
              size={15}
              className="text-muted-foreground"
              aria-hidden="true"
            />
            <label htmlFor={searchId} className="visually-hidden">
              Search tasks
            </label>
            <input
              id={searchId}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.currentTarget.value)}
              placeholder="Search tasks, projects…"
              className="w-44 bg-transparent text-xs text-foreground placeholder:text-muted-foreground focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by project"
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.currentTarget.value)}
            className="h-10 rounded-xl border border-border bg-card px-3 text-xs font-medium text-foreground shadow-xs"
          >
            <option value="ALL">All projects ({projects.length})</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by client visibility"
            value={visibilityFilter}
            onChange={(e) =>
              setVisibilityFilter(
                e.currentTarget.value as "ALL" | "CLIENT" | "PRIVATE",
              )
            }
            className="h-10 rounded-xl border border-border bg-card px-3 text-xs font-medium text-foreground shadow-xs"
          >
            <option value="ALL">All visibility</option>
            <option value="CLIENT">Client visible</option>
            <option value="PRIVATE">Private dev</option>
          </select>
        </div>

        <Button
          variant="primary"
          size="sm"
          disabled={projects.length === 0}
          onClick={() => setCreateOpen(true)}
        >
          <IconPlus size={15} stroke={2} aria-hidden="true" />
          <span>New Task</span>
        </Button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs font-medium text-destructive"
        >
          {errorMsg}
        </div>
      )}

      {projects.length === 0 ? (
        <Card className="p-8 text-sm text-muted-foreground">
          Create a client project first to start tracking tasks across your
          board.
        </Card>
      ) : viewMode === "board" ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {COLUMNS.map((col) => {
            const colTasks = tasksByColumn[col.id];
            const isOver = dragOverColumn === col.id;
            return (
              <section
                key={col.id}
                aria-label={`${col.label} column`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverColumn(col.id);
                }}
                onDragLeave={() => setDragOverColumn(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOverColumn(null);
                  const droppedId =
                    e.dataTransfer.getData("text/plain") || draggedTaskId;
                  if (droppedId) {
                    handleMove(droppedId, col.id);
                  }
                  setDraggedTaskId(null);
                }}
                className={`flex min-h-80 flex-col rounded-2xl border p-3.5 transition-colors ${
                  isOver
                    ? "border-secondary bg-secondary/10"
                    : "border-border bg-muted/25"
                }`}
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <h2 className="font-heading text-sm font-bold text-foreground">
                    {col.label}
                  </h2>
                  <StatusBadge tone="neutral" className="tabular-nums">
                    {colTasks.length}
                  </StatusBadge>
                </div>

                <div className="flex-1 space-y-2.5">
                  {colTasks.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-border/80 p-4 text-center text-xs text-muted-foreground">
                      Drop tasks here
                    </p>
                  ) : (
                    colTasks.map((item) => (
                      <article
                        key={item.task.id}
                        draggable
                        onDragStart={(e) => {
                          setDraggedTaskId(item.task.id);
                          e.dataTransfer.setData("text/plain", item.task.id);
                        }}
                        onDragEnd={() => {
                          setDraggedTaskId(null);
                          setDragOverColumn(null);
                        }}
                        className="cursor-grab space-y-2.5 rounded-xl border border-border bg-card p-3.5 shadow-xs active:cursor-grabbing"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span className="truncate text-[11px] font-semibold text-secondary">
                            {item.projectName}
                          </span>
                          <div className="flex items-center gap-1">
                            {item.task.priority !== "MEDIUM" && (
                              <StatusBadge
                                tone={priorityTone(item.task.priority)}
                              >
                                {formatStatusLabel(item.task.priority)}
                              </StatusBadge>
                            )}
                            <button
                              type="button"
                              disabled={pending}
                              onClick={() =>
                                handleToggleVisibility(
                                  item.task.id,
                                  !item.task.is_client_visible,
                                )
                              }
                              title={
                                item.task.is_client_visible
                                  ? "Visible on Client Portal (click to hide)"
                                  : "Private dev task (click to share on Client Portal)"
                              }
                              aria-label={
                                item.task.is_client_visible
                                  ? `Hide ${item.task.title} from client`
                                  : `Show ${item.task.title} on client portal`
                              }
                              className={`inline-flex size-6 items-center justify-center rounded-md border text-xs transition-colors ${
                                item.task.is_client_visible
                                  ? "border-primary/40 bg-primary/20 text-foreground"
                                  : "border-border bg-muted/40 text-muted-foreground hover:text-foreground"
                              }`}
                            >
                              {item.task.is_client_visible ? (
                                <IconEye size={13} aria-hidden="true" />
                              ) : (
                                <IconEyeOff size={13} aria-hidden="true" />
                              )}
                            </button>
                          </div>
                        </div>

                        <p className="text-sm font-medium text-foreground break-words">
                          {item.task.title}
                        </p>

                        {item.milestoneTitle && (
                          <p className="text-[11px] text-muted-foreground">
                            Milestone: {item.milestoneTitle}
                          </p>
                        )}

                        {item.task.internal_notes && (
                          <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                            <IconLock
                              size={11}
                              className="shrink-0"
                              aria-hidden="true"
                            />
                            <span className="truncate">
                              {item.task.internal_notes}
                            </span>
                          </p>
                        )}

                        <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-2">
                          <select
                            aria-label={`Move "${item.task.title}" status`}
                            disabled={pending}
                            value={col.id}
                            onChange={(e) =>
                              handleMove(
                                item.task.id,
                                e.currentTarget.value as ColumnId,
                              )
                            }
                            className="rounded-md border border-border bg-background px-2 py-1 text-[11px] font-medium text-foreground"
                          >
                            {COLUMNS.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.label}
                              </option>
                            ))}
                          </select>

                          <div className="flex items-center gap-1.5">
                            {item.task.due_date && (
                              <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground tabular-nums">
                                <IconCalendar size={11} aria-hidden="true" />
                                {item.task.due_date}
                              </span>
                            )}
                            <button
                              type="button"
                              disabled={pending}
                              aria-label={`Delete task ${item.task.title}`}
                              onClick={() => handleDelete(item.task.id)}
                              className="inline-flex size-6 items-center justify-center rounded-md text-destructive hover:bg-destructive/10"
                            >
                              <IconTrash size={13} aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      </article>
                    ))
                  )}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-xs">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
              <tr>
                <th className="px-5 py-3 font-medium">Task</th>
                <th className="px-4 py-3 font-medium">Project</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Priority</th>
                <th className="px-4 py-3 font-medium">Portal</th>
                <th className="px-4 py-3 font-medium">Due</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {filteredTasks.map((item) => (
                <tr key={item.task.id} className="hover:bg-muted/20">
                  <td className="px-5 py-3">
                    <p className="font-medium text-foreground">
                      {item.task.title}
                    </p>
                    {item.milestoneTitle && (
                      <p className="text-xs text-muted-foreground">
                        {item.milestoneTitle}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {item.projectName}
                  </td>
                  <td className="px-4 py-3">
                    <select
                      aria-label={`Status for ${item.task.title}`}
                      value={item.task.status}
                      disabled={pending}
                      onChange={(e) =>
                        handleMove(
                          item.task.id,
                          e.currentTarget.value as ColumnId,
                        )
                      }
                      className="rounded-lg border border-border bg-background px-2 py-1 text-xs font-medium text-foreground"
                    >
                      {COLUMNS.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge tone={priorityTone(item.task.priority)}>
                      {formatStatusLabel(item.task.priority)}
                    </StatusBadge>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge
                      tone={item.task.is_client_visible ? "primary" : "neutral"}
                    >
                      {item.task.is_client_visible ? "Client visible" : "Private"}
                    </StatusBadge>
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground tabular-nums">
                    {item.task.due_date || "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* New Task Modal */}
      <ModalDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New Project Task"
        description="Add a private engineering task or a client-visible deliverable."
      >
        <form action={createFormAction} className="space-y-4">
          {createState.message && (
            <div
              role={createState.ok ? "status" : "alert"}
              className={`rounded-xl border p-3 text-xs font-medium ${
                createState.ok
                  ? "border-secondary/30 bg-secondary/10 text-foreground"
                  : "border-destructive/30 bg-destructive/10 text-destructive"
              }`}
            >
              {createState.message}
            </div>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="board-task-proj"
                className="text-sm font-medium text-foreground"
              >
                Project
              </label>
              <select
                id="board-task-proj"
                name="project_id"
                value={selectedCreateProject}
                onChange={(e) => setSelectedCreateProject(e.currentTarget.value)}
                required
                className="form-control rounded-xl border border-input bg-background px-3 py-2.5 text-sm text-foreground"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="board-task-ms"
                className="text-sm font-medium text-foreground"
              >
                Milestone (optional)
              </label>
              <select
                id="board-task-ms"
                name="milestone_id"
                value={taskMilestoneId}
                onChange={(e) => setTaskMilestoneId(e.currentTarget.value)}
                className="form-control rounded-xl border border-input bg-background px-3 py-2.5 text-sm text-foreground"
              >
                <option value="">Unassigned</option>
                {(createProjectObj?.milestones ?? []).map((ms) => (
                  <option key={ms.id} value={ms.id}>
                    {ms.title}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <Input
            name="title"
            label="Task title"
            value={taskTitle}
            onChange={(e) => setTaskTitle(e.currentTarget.value)}
            required
          />
          <Textarea
            name="description"
            label="Description (optional)"
            value={taskDescription}
            onChange={(e) => setTaskDescription(e.currentTarget.value)}
            rows={2}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="board-task-status"
                className="text-sm font-medium text-foreground"
              >
                Status
              </label>
              <select
                id="board-task-status"
                name="status"
                value={taskStatus}
                onChange={(e) =>
                  setTaskStatus(e.currentTarget.value as ColumnId)
                }
                className="form-control rounded-xl border border-input bg-background px-3 py-2.5 text-sm text-foreground"
              >
                {COLUMNS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="board-task-prio"
                className="text-sm font-medium text-foreground"
              >
                Priority
              </label>
              <select
                id="board-task-prio"
                name="priority"
                value={taskPriority}
                onChange={(e) => setTaskPriority(e.currentTarget.value)}
                className="form-control rounded-xl border border-input bg-background px-3 py-2.5 text-sm text-foreground"
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </select>
            </div>
            <Input
              name="due_date"
              type="date"
              label="Due date"
              value={taskDueDate}
              onChange={(e) => setTaskDueDate(e.currentTarget.value)}
            />
          </div>
          <Input
            name="internal_notes"
            label="Private engineering note (never shown to clients)"
            value={taskInternalNotes}
            onChange={(e) => setTaskInternalNotes(e.currentTarget.value)}
          />
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-foreground">
            <input
              type="checkbox"
              name="is_client_visible"
              checked={taskClientVisible}
              onChange={(e) => setTaskClientVisible(e.currentTarget.checked)}
              className="size-4 accent-secondary"
            />
            <span>Visible on Client Portal</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setCreateOpen(false)}
            >
              Cancel
            </Button>
            <SubmitButton variant="primary" pendingLabel="Creating…">
              Create Task
            </SubmitButton>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
