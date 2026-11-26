"use client";

import type { AdminProjectOut } from "@lerhem/api-client";
import { Badge, Card, Input } from "@lerhem/ui";
import {
  createMilestoneAction,
  createTaskAction,
  cycleMilestoneStatusAction,
  updateTaskQuickAction,
} from "@/app/actions/admin";
import SubmitButton from "@/components/SubmitButton";
import { formatStatusLabel } from "@/lib/formatters";

const nextMilestoneStatus: Record<string, string> = {
  PENDING: "IN_PROGRESS",
  IN_PROGRESS: "COMPLETED",
  COMPLETED: "PENDING",
};

export default function ProjectCard({ project }: { project: AdminProjectOut }) {
  const progress = Math.max(0, Math.min(100, project.progress_percent));

  return (
    <Card className="min-w-0 space-y-6 p-6 sm:p-8">
      <div className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">{project.organization_name}</Badge>
            <Badge variant="outline">{formatStatusLabel(project.status)}</Badge>
            {project.repo_full_name && (
              <Badge variant="muted" className="max-w-full truncate font-mono">
                {project.repo_full_name}
              </Badge>
            )}
          </div>
          <h2 className="mt-2 font-heading text-2xl font-bold text-foreground break-words">
            {project.name}
          </h2>
          {project.summary && (
            <p className="mt-1 max-w-prose text-sm text-muted-foreground break-words">
              {project.summary}
            </p>
          )}
        </div>

        <div className="w-full shrink-0 space-y-1.5 sm:w-48 sm:text-end">
          <div className="flex items-baseline justify-between gap-2 sm:block">
            <span className="text-xs font-medium text-muted-foreground">
              Milestone progress
            </span>
            <p className="font-heading text-3xl font-bold text-foreground tabular-nums">
              {progress}%
            </p>
          </div>
          <div
            role="progressbar"
            aria-label={`Milestone progress for ${project.name}`}
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-2 w-full overflow-hidden rounded-md bg-muted"
          >
            <div
              className="h-full rounded-md bg-secondary transition-[width] duration-200"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 xl:grid-cols-2">
        {/* Milestones */}
        <div className="min-w-0 space-y-4">
          <h3 className="font-heading text-lg font-semibold text-foreground tabular-nums">
            Milestones ({project.milestones.length})
          </h3>
          {project.milestones.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
              No milestones yet. Add the first delivery checkpoint below.
            </p>
          ) : (
            <ul className="space-y-2">
              {project.milestones.map((ms) => {
                const nextStatus =
                  nextMilestoneStatus[ms.status] ?? "IN_PROGRESS";
                return (
                  <li
                    key={ms.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/30 px-4 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-foreground break-words">
                        {ms.title}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatStatusLabel(ms.status)}
                      </p>
                    </div>
                    <form action={cycleMilestoneStatusAction}>
                      <input type="hidden" name="milestone_id" value={ms.id} />
                      <input
                        type="hidden"
                        name="next_status"
                        value={nextStatus}
                      />
                      <SubmitButton
                        variant="outline"
                        size="sm"
                        pendingLabel="Updating…"
                        aria-label={`Mark milestone "${ms.title}" as ${formatStatusLabel(nextStatus)}`}
                      >
                        Mark {formatStatusLabel(nextStatus)}
                      </SubmitButton>
                    </form>
                  </li>
                );
              })}
            </ul>
          )}

          <form
            action={createMilestoneAction}
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <input type="hidden" name="project_id" value={project.id} />
            <div className="min-w-0 flex-1">
              <Input name="title" label="Add milestone" required />
            </div>
            <SubmitButton
              variant="outline"
              size="md"
              pendingLabel="Adding…"
              aria-label={`Add milestone to ${project.name}`}
            >
              Add
            </SubmitButton>
          </form>
        </div>

        {/* Tasks with client_visible toggle */}
        <div className="min-w-0 space-y-4">
          <h3 className="font-heading text-lg font-semibold text-foreground tabular-nums">
            Tasks ({project.tasks.length})
          </h3>
          {project.tasks.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
              No tasks yet. Create a private dev task or a client-visible update
              below.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {project.tasks.map((task) => (
                <li
                  key={task.id}
                  className="space-y-2 rounded-xl border border-border bg-background p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-foreground break-words">
                        {task.title}
                      </p>
                      {task.internal_notes && (
                        <p className="mt-0.5 text-xs text-muted-foreground break-words">
                          Internal note: {task.internal_notes}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge
                        variant={task.is_client_visible ? "primary" : "muted"}
                      >
                        {task.is_client_visible
                          ? "Client visible"
                          : "Private dev task"}
                      </Badge>
                      <Badge variant="outline">
                        {formatStatusLabel(task.status)}
                      </Badge>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <form action={updateTaskQuickAction}>
                      <input type="hidden" name="task_id" value={task.id} />
                      <input
                        type="hidden"
                        name="is_client_visible"
                        value={String(!task.is_client_visible)}
                      />
                      <SubmitButton
                        variant="ghost"
                        size="sm"
                        pendingLabel="Updating…"
                        aria-label={
                          task.is_client_visible
                            ? `Hide "${task.title}" from client portal`
                            : `Show "${task.title}" on client portal`
                        }
                      >
                        {task.is_client_visible
                          ? "Hide from client"
                          : "Show on client portal"}
                      </SubmitButton>
                    </form>

                    <form action={updateTaskQuickAction}>
                      <input type="hidden" name="task_id" value={task.id} />
                      <input
                        type="hidden"
                        name="status"
                        value={task.status === "DONE" ? "IN_PROGRESS" : "DONE"}
                      />
                      <SubmitButton
                        variant="outline"
                        size="sm"
                        pendingLabel="Updating…"
                        aria-label={
                          task.status === "DONE"
                            ? `Reopen task "${task.title}"`
                            : `Mark task "${task.title}" as done`
                        }
                      >
                        {task.status === "DONE" ? "Reopen" : "Mark Done"}
                      </SubmitButton>
                    </form>
                  </div>

                  {task.comments.length > 0 && (
                    <div className="mt-2 space-y-1 border-t border-border pt-2 text-xs text-muted-foreground">
                      {task.comments.map((c) => (
                        <p key={c.id} className="break-words">
                          <strong className="text-foreground">
                            {c.author_name}:
                          </strong>{" "}
                          {c.body}
                        </p>
                      ))}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}

          <form
            action={createTaskAction}
            className="space-y-3 rounded-xl border border-border bg-muted/20 p-4"
          >
            <input type="hidden" name="project_id" value={project.id} />
            <Input name="title" label="New task title" required />
            <Input
              name="internal_notes"
              label="Private engineering note (never sent to client API)"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id={`vis-${project.id}`}
                  name="is_client_visible"
                  className="size-4 accent-secondary"
                />
                <label
                  htmlFor={`vis-${project.id}`}
                  className="cursor-pointer text-sm font-medium text-foreground"
                >
                  Visible on Client Portal
                </label>
              </div>
              <SubmitButton
                variant="secondary"
                size="sm"
                pendingLabel="Adding…"
                aria-label={`Add task to ${project.name}`}
              >
                Add Task
              </SubmitButton>
            </div>
          </form>
        </div>
      </div>
    </Card>
  );
}
