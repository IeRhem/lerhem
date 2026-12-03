"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import {
  IconArrowRight,
  IconArticle,
  IconBrandGithub,
  IconBriefcase,
  IconBuilding,
  IconCalendar,
  IconCheck,
  IconCircleCheck,
  IconCircleDashed,
  IconExternalLink,
  IconEye,
  IconEyeOff,
  IconLock,
  IconMessage,
  IconPencil,
  IconPlus,
  IconProgress,
  IconReceipt,
  IconRefresh,
  IconSend,
  IconShieldCheck,
  IconTrash,
  IconWorld,
  IconX,
} from "@tabler/icons-react";
import type {
  AdminProjectOut,
  AdminTaskOut,
  MilestoneOut,
} from "@lerhem/api-client";
import { Input } from "@lerhem/ui";
import {
  createAdminTaskCommentAction,
  createMilestoneAction,
  createTaskAction,
  cycleMilestoneStatusAction,
  deleteMilestoneAction,
  deleteTaskAction,
  draftCaseStudyFromProjectAction,
  updateTaskQuickAction,
} from "@/app/actions/admin";
import { StatusBadge, type StatusTone } from "@/components/StatusBadge";
import SubmitButton from "@/components/SubmitButton";
import { formatMoney, formatStatusLabel, formatUtcDateTime } from "@/lib/formatters";
import {
  MilestoneEditDialog,
  ProjectEditDialog,
  TaskEditDialog,
} from "./ProjectEditModals";
import ProjectDocumentsBar from "./ProjectDocumentsBar";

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

function invoiceTone(status: string): StatusTone {
  switch (status) {
    case "PAID":
      return "primary";
    case "SENT":
      return "secondary";
    default:
      return "neutral";
  }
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

export default function ProjectCard({ project }: { project: AdminProjectOut }) {
  const [showTaskForm, setShowTaskForm] = useState(project.tasks.length === 0);
  const [projectEditOpen, setProjectEditOpen] = useState(false);
  const [editingMilestone, setEditingMilestone] =
    useState<MilestoneOut | null>(null);
  const [editingTask, setEditingTask] = useState<AdminTaskOut | null>(null);
  const [openComments, setOpenComments] = useState<Record<string, boolean>>({});
  const [draftPending, startDraftTransition] = useTransition();
  const [draftFeedback, setDraftFeedback] = useState<{
    ok?: boolean;
    message?: string;
  }>({});

  function handleDraftCaseStudy() {
    startDraftTransition(async () => {
      const res = await draftCaseStudyFromProjectAction(project.id);
      setDraftFeedback({ ok: res.ok, message: res.message });
    });
  }

  const progress = Math.max(0, Math.min(100, project.progress_percent));
  const currency = project.organization_currency || "USD";

  const milestoneTitleById = useMemo(() => {
    const map = new Map<string, string>();
    for (const ms of project.milestones) {
      map.set(ms.id, ms.title);
    }
    return map;
  }, [project.milestones]);

  return (
    <section
      aria-label={project.name}
      className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs"
    >
      {/* Project Header Band */}
      <div className="flex flex-col gap-4 border-b border-border bg-muted/25 px-6 py-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge
              tone="secondary"
              icon={<IconBuilding size={13} stroke={2} aria-hidden="true" />}
            >
              {project.organization_name}
            </StatusBadge>
            <StatusBadge status={project.status} />
            {project.target_launch_date && (
              <StatusBadge
                tone="outline"
                icon={<IconCalendar size={13} stroke={1.75} aria-hidden="true" />}
              >
                Target: {project.target_launch_date}
              </StatusBadge>
            )}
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
            {project.staging_url && (
              <a
                href={project.staging_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2.5 py-1 text-xs font-medium text-secondary hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <IconWorld size={13} stroke={1.75} aria-hidden="true" />
                <span>Staging</span>
              </a>
            )}
            {project.production_url && (
              <a
                href={project.production_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <IconExternalLink size={13} stroke={1.75} aria-hidden="true" />
                <span>Production</span>
              </a>
            )}
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-3">
            <h2 className="font-heading text-2xl font-bold text-foreground break-words">
              {project.name}
            </h2>
            <button
              type="button"
              onClick={() => setProjectEditOpen(true)}
              aria-label={`Edit project "${project.name}"`}
              className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <IconPencil size={13} stroke={1.75} aria-hidden="true" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              disabled={draftPending}
              onClick={handleDraftCaseStudy}
              aria-label={`Draft portfolio case study from "${project.name}"`}
              className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-medium text-secondary transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
            >
              <IconArticle size={13} stroke={1.75} aria-hidden="true" />
              <span>
                {draftPending ? "Drafting…" : "Draft Case Study"}
              </span>
            </button>
          </div>

          {draftFeedback.message && (
            <div
              role={draftFeedback.ok ? "status" : "alert"}
              className={`mt-2 flex flex-wrap items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium ${
                draftFeedback.ok
                  ? "bg-primary/20 text-foreground"
                  : "border border-destructive/30 bg-destructive/10 text-destructive"
              }`}
            >
              <span>{draftFeedback.message}</span>
              {draftFeedback.ok && (
                <Link
                  href="/content"
                  className="font-semibold text-secondary hover:underline"
                >
                  Open in Content Studio &rarr;
                </Link>
              )}
            </div>
          )}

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
        {/* Start Pane: Milestones & Billing */}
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
                const formattedAmount = formatMoney(
                  ms.invoice_amount,
                  currency,
                );
                const showInvoice =
                  ms.invoice_status !== "NONE" || Boolean(formattedAmount);

                return (
                  <li
                    key={ms.id}
                    className="flex flex-wrap items-start justify-between gap-3 py-3.5 first:pt-1 last:pb-1"
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-2.5">
                      <span className="mt-0.5">
                        {renderMilestoneIcon(ms.status)}
                      </span>
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="text-sm font-medium text-foreground break-words">
                          {ms.title}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                          <span>{formatStatusLabel(ms.status)}</span>
                          {ms.due_date && (
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <IconCalendar
                                size={12}
                                stroke={1.75}
                                aria-hidden="true"
                              />
                              <span>Due {ms.due_date}</span>
                            </span>
                          )}
                          {ms.client_approved_at && (
                            <StatusBadge
                              tone="primary"
                              icon={
                                <IconShieldCheck
                                  size={12}
                                  stroke={2}
                                  aria-hidden="true"
                                />
                              }
                            >
                              Approved
                              {ms.client_approved_by_name
                                ? ` by ${ms.client_approved_by_name}`
                                : ""}
                              {" · "}
                              {formatUtcDateTime(ms.client_approved_at)}
                            </StatusBadge>
                          )}
                        </div>
                        {showInvoice && (
                          <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
                            <StatusBadge
                              tone={invoiceTone(ms.invoice_status)}
                              icon={
                                <IconReceipt
                                  size={12}
                                  stroke={1.75}
                                  aria-hidden="true"
                                />
                              }
                            >
                              {formattedAmount ? `${formattedAmount} · ` : ""}
                              {formatStatusLabel(ms.invoice_status)}
                            </StatusBadge>
                            <Link
                              href={`/invoices/${project.slug}/${ms.id}`}
                              className="inline-flex items-center gap-1 text-xs font-medium text-foreground hover:text-secondary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                            >
                              <IconReceipt
                                size={12}
                                stroke={1.75}
                                aria-hidden="true"
                              />
                              <span>
                                {ms.invoice_status === "PAID"
                                  ? "Receipt"
                                  : "Invoice"}
                              </span>
                            </Link>
                            {ms.payment_url && (
                              <a
                                href={ms.payment_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-medium text-secondary hover:underline"
                              >
                                <span>Payment link</span>
                                <IconExternalLink
                                  size={11}
                                  stroke={2}
                                  aria-hidden="true"
                                />
                              </a>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditingMilestone(ms)}
                        aria-label={`Edit milestone "${ms.title}"`}
                        className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      >
                        <IconPencil
                          size={13}
                          stroke={1.75}
                          aria-hidden="true"
                        />
                        <span>Edit</span>
                      </button>

                      <form action={cycleMilestoneStatusAction}>
                        <input
                          type="hidden"
                          name="milestone_id"
                          value={ms.id}
                        />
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

                      <form action={deleteMilestoneAction}>
                        <input
                          type="hidden"
                          name="milestone_id"
                          value={ms.id}
                        />
                        <SubmitButton
                          variant="ghost"
                          size="sm"
                          pendingLabel="…"
                          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                          aria-label={`Delete milestone "${ms.title}"`}
                        >
                          <IconTrash
                            size={14}
                            stroke={1.75}
                            aria-hidden="true"
                          />
                        </SubmitButton>
                      </form>
                    </div>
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

        {/* End Pane: Tasks with Client Visibility & Comment Replies */}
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
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input name="title" label="New task title" required />
                {project.milestones.length > 0 && (
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor={`task-ms-${project.id}`}
                      className="text-sm font-medium text-foreground"
                    >
                      Milestone (optional)
                    </label>
                    <select
                      id={`task-ms-${project.id}`}
                      name="milestone_id"
                      defaultValue=""
                      className="form-control rounded-xl border border-input bg-background px-3 py-3 text-sm text-foreground"
                    >
                      <option value="">Unassigned</option>
                      {project.milestones.map((ms) => (
                        <option key={ms.id} value={ms.id}>
                          {ms.title}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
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
              {project.tasks.map((task) => {
                const assignedMilestone = task.milestone_id
                  ? milestoneTitleById.get(task.milestone_id)
                  : undefined;
                const commentsExpanded =
                  openComments[task.id] ?? task.comments.length > 0;

                return (
                  <li
                    key={task.id}
                    className="space-y-2.5 py-3.5 first:pt-1 last:pb-1"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="text-sm font-medium text-foreground break-words">
                          {task.title}
                        </p>
                        {task.description && (
                          <p className="text-xs text-muted-foreground break-words">
                            {task.description}
                          </p>
                        )}
                        {assignedMilestone && (
                          <p className="text-xs font-medium text-secondary">
                            Milestone: {assignedMilestone}
                          </p>
                        )}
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
                        {task.priority !== "MEDIUM" && (
                          <StatusBadge tone={priorityTone(task.priority)}>
                            {formatStatusLabel(task.priority)}
                          </StatusBadge>
                        )}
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

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditingTask(task)}
                        aria-label={`Edit task "${task.title}"`}
                        className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      >
                        <IconPencil
                          size={13}
                          stroke={1.75}
                          aria-hidden="true"
                        />
                        <span>Edit</span>
                      </button>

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

                      <button
                        type="button"
                        aria-expanded={commentsExpanded}
                        onClick={() =>
                          setOpenComments((prev) => ({
                            ...prev,
                            [task.id]: !commentsExpanded,
                          }))
                        }
                        className="inline-flex min-h-8 items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      >
                        <IconMessage
                          size={13}
                          stroke={1.75}
                          aria-hidden="true"
                        />
                        <span className="tabular-nums">
                          {task.comments.length}
                        </span>
                      </button>

                      <form action={deleteTaskAction}>
                        <input type="hidden" name="task_id" value={task.id} />
                        <SubmitButton
                          variant="ghost"
                          size="sm"
                          pendingLabel="…"
                          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                          aria-label={`Delete task "${task.title}"`}
                        >
                          <IconTrash
                            size={14}
                            stroke={1.75}
                            aria-hidden="true"
                          />
                        </SubmitButton>
                      </form>
                    </div>

                    {commentsExpanded && (
                      <div className="space-y-2 rounded-xl border border-border/70 bg-muted/20 p-3 text-xs">
                        {task.comments.length === 0 ? (
                          <p className="text-muted-foreground">
                            No comments yet. Post a reply below.
                          </p>
                        ) : (
                          <div className="space-y-1.5">
                            {task.comments.map((c) => (
                              <p
                                key={c.id}
                                className="text-muted-foreground break-words"
                              >
                                <strong className="text-foreground">
                                  {c.author_name}
                                  {c.author_role === "ADMIN" ? " (You)" : ""}:
                                </strong>{" "}
                                {c.body}
                              </p>
                            ))}
                          </div>
                        )}
                        <form
                          action={createAdminTaskCommentAction}
                          className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-end"
                        >
                          <input
                            type="hidden"
                            name="task_id"
                            value={task.id}
                          />
                          <div className="min-w-0 flex-1">
                            <Input
                              name="body"
                              label={`Reply on "${task.title}"`}
                              placeholder="Post an update or answer client feedback…"
                              required
                            />
                          </div>
                          <SubmitButton
                            variant="outline"
                            size="sm"
                            pendingLabel="Sending…"
                            aria-label={`Send reply on task "${task.title}"`}
                          >
                            <IconSend
                              size={13}
                              stroke={1.75}
                              aria-hidden="true"
                            />
                            <span>Reply</span>
                          </SubmitButton>
                        </form>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      <ProjectDocumentsBar
        projectId={project.id}
        projectName={project.name}
        documents={project.documents ?? []}
      />

      <ProjectEditDialog
        project={project}
        open={projectEditOpen}
        onClose={() => setProjectEditOpen(false)}
      />
      <MilestoneEditDialog
        milestone={editingMilestone}
        currency={currency}
        open={editingMilestone !== null}
        onClose={() => setEditingMilestone(null)}
      />
      <TaskEditDialog
        task={editingTask}
        milestones={project.milestones}
        open={editingTask !== null}
        onClose={() => setEditingTask(null)}
      />
    </section>
  );
}
