"use client";

import { useState } from "react";
import {
  IconArrowRight,
  IconBrandGithub,
  IconBriefcase,
  IconBuilding,
  IconCheck,
  IconCircleCheck,
  IconCircleDashed,
  IconExternalLink,
  IconEye,
  IconEyeOff,
  IconLock,
  IconPlus,
  IconProgress,
  IconRefresh,
  IconX,
} from "@tabler/icons-react";
import type { AdminProjectOut } from "@lerhem/api-client";
import { Input } from "@lerhem/ui";
import {
  createMilestoneAction,
  createTaskAction,
  cycleMilestoneStatusAction,
  updateTaskQuickAction,
} from "@/app/actions/admin";
import { StatusBadge } from "@/components/StatusBadge";
import SubmitButton from "@/components/SubmitButton";
import { formatStatusLabel } from "@/lib/formatters";

const nextMilestoneStatus: Record<string, string> = {
  PENDING: "IN_PROGRESS",
  IN_PROGRESS: "COMPLETED",
  COMPLETED: "PENDING",
};

function renderMilestoneIcon(status: string) {
  switch (status) {
    case "COMPLETED":
      return (
        <IconCircleCheck
          size={18}
          stroke={1.75}
          className="shrink-0 text-primary-foreground"
          aria-hidden="true"
        />
      );
    case "IN_PROGRESS":
      return (
        <IconProgress
          size={18}
          stroke={1.75}
          className="shrink-0 text-secondary"
          aria-hidden="true"
        />
      );
    default:
      return (
        <IconCircleDashed
          size={18}
          stroke={1.75}
          className="shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
      );
  }
}

export default function ProjectCard({ project }: { project: AdminProjectOut }) {
  const [showTaskForm, setShowTaskForm] = useState(project.tasks.length === 0);
  const progress = Math.max(0, Math.min(100, project.progress_percent));

  return (
    <section
      aria-label={project.name}
      className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs"
    >
      {/* Project Header Band */}
      <div className="flex flex-col gap-4 border-b border-border bg-muted/25 px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge
              tone="secondary"
              icon={<IconBuilding size={13} stroke={2} aria-hidden="true" />}
            >
              {project.organization_name}
            </StatusBadge>
            <StatusBadge status={project.status} />
            {project.repo_full_name && (
              <a
                href={`https://github.com/${project.repo_full_name}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex max-w-full items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1 font-mono text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <IconBrandGithub
                  size={13}
                  stroke={2}
                  className="shrink-0"
                  aria-hidden="true"
                />
                <span className="truncate">{project.repo_full_name}</span>
                <IconExternalLink
                  size={12}
                  stroke={2}
                  className="shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
              </a>
            )}
          </div>
          <h2 className="mt-2.5 font-heading text-2xl font-bold text-foreground break-words">
            {project.name}
          </h2>
          {project.summary && (
            <p className="mt-1 max-w-prose text-sm text-muted-foreground break-words">
              {project.summary}
            </p>
          )}
        </div>

        <div className="w-full shrink-0 space-y-1.5 sm:w-52 sm:text-end">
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

      {/* Split Workspace Body: Milestones | Tasks */}
      <div className="grid grid-cols-1 divide-y divide-border xl:grid-cols-2 xl:divide-x xl:divide-y-0">
        {/* Start Pane: Milestones */}
        <div className="min-w-0 space-y-4 p-6">
          <div className="flex items-center gap-2">
            <IconBriefcase
              size={18}
              stroke={1.75}
              className="text-secondary"
              aria-hidden="true"
            />
            <h3 className="font-heading text-lg font-semibold text-foreground tabular-nums">
              Milestones ({project.milestones.length})
            </h3>
          </div>

          {project.milestones.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
              No milestones yet. Add the first delivery checkpoint below.
            </p>
          ) : (
            <ul className="divide-y divide-border/70">
              {project.milestones.map((ms) => {
                const nextStatus =
                  nextMilestoneStatus[ms.status] ?? "IN_PROGRESS";
                return (
                  <li
                    key={ms.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-2.5">
                      <span className="mt-0.5">
                        {renderMilestoneIcon(ms.status)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-foreground break-words">
                          {ms.title}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatStatusLabel(ms.status)}
                        </p>
                      </div>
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
                        <IconArrowRight
                          size={14}
                          stroke={2}
                          aria-hidden="true"
                        />
                        <span>Mark {formatStatusLabel(nextStatus)}</span>
                      </SubmitButton>
                    </form>
                  </li>
                );
              })}
            </ul>
          )}

          <form
            action={createMilestoneAction}
            className="flex flex-col gap-3 border-t border-border/70 pt-4 sm:flex-row sm:items-end"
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
              <IconPlus size={16} stroke={2} aria-hidden="true" />
              <span>Add</span>
            </SubmitButton>
          </form>
        </div>

        {/* End Pane: Tasks with Client Visibility */}
        <div className="min-w-0 space-y-4 p-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <IconCircleCheck
                size={18}
                stroke={1.75}
                className="text-secondary"
                aria-hidden="true"
              />
              <h3 className="font-heading text-lg font-semibold text-foreground tabular-nums">
                Tasks ({project.tasks.length})
              </h3>
            </div>
            <button
              type="button"
              aria-expanded={showTaskForm}
              onClick={() => setShowTaskForm((prev) => !prev)}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {showTaskForm ? (
                <>
                  <IconX size={14} stroke={2} aria-hidden="true" />
                  <span>Close form</span>
                </>
              ) : (
                <>
                  <IconPlus size={14} stroke={2} aria-hidden="true" />
                  <span>New task</span>
                </>
              )}
            </button>
          </div>

          {showTaskForm && (
            <form
              action={createTaskAction}
              className="space-y-3 rounded-xl border border-border bg-muted/25 p-4"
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
                  <IconPlus size={14} stroke={2} aria-hidden="true" />
                  <span>Add Task</span>
                </SubmitButton>
              </div>
            </form>
          )}

          {project.tasks.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
              No tasks yet. Create a private dev task or a client-visible update
              above.
            </p>
          ) : (
            <ul className="divide-y divide-border/70">
              {project.tasks.map((task) => (
                <li key={task.id} className="space-y-2.5 py-3.5 first:pt-1 last:pb-1">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-sm font-medium text-foreground break-words">
                        {task.title}
                      </p>
                      {task.internal_notes && (
                        <p className="inline-flex items-start gap-1.5 text-xs text-muted-foreground break-words">
                          <IconLock
                            size={13}
                            stroke={1.75}
                            className="mt-0.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>Internal note: {task.internal_notes}</span>
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge
                        tone={task.is_client_visible ? "primary" : "neutral"}
                        icon={
                          task.is_client_visible ? (
                            <IconEye
                              size={13}
                              stroke={2}
                              aria-hidden="true"
                            />
                          ) : (
                            <IconEyeOff
                              size={13}
                              stroke={2}
                              aria-hidden="true"
                            />
                          )
                        }
                      >
                        {task.is_client_visible
                          ? "Client visible"
                          : "Private"}
                      </StatusBadge>
                      <StatusBadge status={task.status} />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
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
                        {task.is_client_visible ? (
                          <>
                            <IconEyeOff
                              size={14}
                              stroke={1.75}
                              aria-hidden="true"
                            />
                            <span>Hide from client</span>
                          </>
                        ) : (
                          <>
                            <IconEye
                              size={14}
                              stroke={1.75}
                              aria-hidden="true"
                            />
                            <span>Show on client portal</span>
                          </>
                        )}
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
                        {task.status === "DONE" ? (
                          <>
                            <IconRefresh
                              size={14}
                              stroke={1.75}
                              aria-hidden="true"
                            />
                            <span>Reopen</span>
                          </>
                        ) : (
                          <>
                            <IconCheck
                              size={14}
                              stroke={2}
                              aria-hidden="true"
                            />
                            <span>Mark Done</span>
                          </>
                        )}
                      </SubmitButton>
                    </form>
                  </div>

                  {task.comments.length > 0 && (
                    <div className="space-y-1 border-t border-border/60 pt-2 text-xs text-muted-foreground">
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
        </div>
      </div>
    </section>
  );
}
