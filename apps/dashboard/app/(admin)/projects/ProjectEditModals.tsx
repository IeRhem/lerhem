"use client";

import { useActionState, useId, useState, useTransition } from "react";
import { IconCheck, IconLinkPlus, IconTrash } from "@tabler/icons-react";
import type {
  AdminProjectOut,
  AdminTaskOut,
  MilestoneOut,
} from "@lerhem/api-client";
import { Button, Input, ModalDialog, Textarea } from "@lerhem/ui";
import {
  createMilestoneCheckoutAction,
  deleteProjectAction,
  updateMilestoneAction,
  updateProjectAction,
  updateTaskAction,
  type ActionResult,
} from "@/app/actions/admin";
import { formatStatusLabel } from "@/lib/formatters";

const initialResult: ActionResult = { ok: false };
const projectStatuses = [
  "DISCOVERY",
  "ACTIVE",
  "REVIEW",
  "COMPLETED",
  "ON_HOLD",
] as const;
const milestoneStatuses = ["PENDING", "IN_PROGRESS", "COMPLETED"] as const;
const invoiceStatuses = ["NONE", "DRAFT", "SENT", "PAID"] as const;
const taskStatuses = ["BACKLOG", "IN_PROGRESS", "IN_REVIEW", "DONE"] as const;
const taskPriorities = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;

export function ProjectEditDialog({
  project,
  open,
  onClose,
}: {
  project: AdminProjectOut;
  open: boolean;
  onClose: () => void;
}) {
  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      lightDismiss={false}
      title={`Edit: ${project.name}`}
      description="Update engagement status, repository link, staging/production URLs, and launch target."
    >
      {open && (
        <ProjectEditForm key={project.id} project={project} onClose={onClose} />
      )}
    </ModalDialog>
  );
}

function ProjectEditForm({
  project,
  onClose,
}: {
  project: AdminProjectOut;
  onClose: () => void;
}) {
  const statusId = useId();
  const [state, formAction, pending] = useActionState(
    updateProjectAction,
    initialResult,
  );
  const [delState, delAction, delPending] = useActionState(
    deleteProjectAction,
    initialResult,
  );
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <div className="space-y-5">
      <form action={formAction} className="space-y-4">
        <input type="hidden" name="project_id" value={project.id} />

        {(state.message || delState.message) && (
          <p
            role={(state.ok || delState.ok) ? "status" : "alert"}
            aria-live="polite"
            className={`rounded-xl p-3 text-sm font-medium ${
              state.ok
                ? "bg-primary/20 text-foreground"
                : "border border-destructive/30 bg-destructive/10 text-destructive"
            }`}
          >
            {delState.message || state.message}
          </p>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            name="name"
            label="Project name"
            required
            defaultValue={project.name}
          />
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor={statusId}
              className="text-sm font-medium text-foreground"
            >
              Status
            </label>
            <select
              id={statusId}
              name="status"
              defaultValue={project.status}
              className="form-control rounded-xl border border-input bg-background px-4 py-3 text-foreground"
            >
              {projectStatuses.map((s) => (
                <option key={s} value={s}>
                  {formatStatusLabel(s)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            name="repo_full_name"
            label="GitHub repo (owner/name)"
            identifierField
            defaultValue={project.repo_full_name}
          />
          <Input
            type="date"
            name="target_launch_date"
            label="Target launch date"
            defaultValue={project.target_launch_date ?? ""}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            type="url"
            name="staging_url"
            label="Staging URL"
            defaultValue={project.staging_url}
          />
          <Input
            type="url"
            name="production_url"
            label="Production URL"
            defaultValue={project.production_url}
          />
        </div>

        <Textarea
          name="summary"
          label="Project scope summary"
          rows={3}
          defaultValue={project.summary}
        />

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
            onClick={() => setConfirmDelete((prev) => !prev)}
          >
            <IconTrash size={14} stroke={1.75} aria-hidden="true" />
            <span>Delete project</span>
          </Button>

          <div className="flex items-center gap-2.5">
            <Button type="button" variant="ghost" onClick={onClose}>
              Close
            </Button>
            <Button type="submit" variant="primary" disabled={pending}>
              <IconCheck size={16} stroke={2} aria-hidden="true" />
              <span>{pending ? "Saving…" : "Save Changes"}</span>
            </Button>
          </div>
        </div>
      </form>

      {confirmDelete && (
        <form
          action={delAction}
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-3.5 text-sm"
        >
          <input type="hidden" name="project_id" value={project.id} />
          <span className="font-medium text-destructive">
            Permanently delete &ldquo;{project.name}&rdquo; and its tasks?
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setConfirmDelete(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={delPending}
              className="bg-destructive text-background hover:opacity-90"
            >
              {delPending ? "Deleting…" : "Confirm Delete"}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

export function MilestoneEditDialog({
  milestone,
  currency,
  open,
  onClose,
}: {
  milestone: MilestoneOut | null;
  currency: string;
  open: boolean;
  onClose: () => void;
}) {
  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      lightDismiss={false}
      title={milestone ? `Edit Milestone: ${milestone.title}` : "Edit Milestone"}
      description="Update delivery status, due date, and client-facing invoice payment details."
    >
      {open && milestone && (
        <MilestoneEditForm
          key={milestone.id}
          milestone={milestone}
          currency={currency}
          onClose={onClose}
        />
      )}
    </ModalDialog>
  );
}

function normalizeAmountValue(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0) return trimmed;
  return parsed.toFixed(2);
}

function MilestoneEditForm({
  milestone,
  currency,
  onClose,
}: {
  milestone: MilestoneOut;
  currency: string;
  onClose: () => void;
}) {
  const statusId = useId();
  const invStatusId = useId();
  const initialAmountStr =
    milestone.invoice_amount !== null &&
    milestone.invoice_amount !== undefined
      ? String(milestone.invoice_amount)
      : "";
  const [invoiceAmount, setInvoiceAmount] = useState(initialAmountStr);
  const [paymentUrl, setPaymentUrl] = useState(milestone.payment_url);
  const [generatedUrl, setGeneratedUrl] = useState<string | null>(null);
  const [checkoutResult, setCheckoutResult] = useState<ActionResult | null>(
    null,
  );
  const [generatingCheckout, startCheckoutTransition] = useTransition();
  const savedAmountNormalized = normalizeAmountValue(initialAmountStr);
  const currentAmountNormalized = normalizeAmountValue(invoiceAmount);
  const isAmountDirty = currentAmountNormalized !== savedAmountNormalized;
  const parsedAmount = Number(invoiceAmount);
  const hasPositiveAmount =
    invoiceAmount.trim().length > 0 &&
    Number.isFinite(parsedAmount) &&
    parsedAmount > 0;

  const [state, formAction, pending] = useActionState(
    async (prev: ActionResult, formData: FormData) => {
      const amountChanged = currentAmountNormalized !== savedAmountNormalized;
      const submittedUrl = String(formData.get("payment_url") ?? "").trim();
      const res = await updateMilestoneAction(prev, formData);
      if (res.ok && amountChanged && (!submittedUrl || submittedUrl === milestone.payment_url)) {
        setPaymentUrl("");
        setGeneratedUrl(null);
        setCheckoutResult(null);
      }
      return res;
    },
    initialResult,
  );

  function handleAmountChange(nextValue: string) {
    setInvoiceAmount(nextValue);
    if (normalizeAmountValue(nextValue) !== savedAmountNormalized) {
      setCheckoutResult(null);
      if (generatedUrl && paymentUrl === generatedUrl) {
        setPaymentUrl("");
      }
    }
  }

  function handleGenerateCheckout() {
    if (isAmountDirty || !hasPositiveAmount) return;
    setCheckoutResult(null);
    startCheckoutTransition(async () => {
      const res = await createMilestoneCheckoutAction(milestone.id);
      setCheckoutResult(res);
      if (res.ok && res.paymentUrl) {
        setGeneratedUrl(res.paymentUrl);
        setPaymentUrl(res.paymentUrl);
      }
    });
  }

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="milestone_id" value={milestone.id} />

      {state.message && (
        <p
          role={state.ok ? "status" : "alert"}
          aria-live="polite"
          className={`rounded-xl p-3 text-sm font-medium ${
            state.ok
              ? "bg-primary/20 text-foreground"
              : "border border-destructive/30 bg-destructive/10 text-destructive"
          }`}
        >
          {state.message}
        </p>
      )}

      <Input
        name="title"
        label="Milestone title"
        required
        defaultValue={milestone.title}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor={statusId}
            className="text-sm font-medium text-foreground"
          >
            Delivery status
          </label>
          <select
            id={statusId}
            name="status"
            defaultValue={milestone.status}
            className="form-control rounded-xl border border-input bg-background px-4 py-3 text-foreground"
          >
            {milestoneStatuses.map((s) => (
              <option key={s} value={s}>
                {formatStatusLabel(s)}
              </option>
            ))}
          </select>
        </div>

        <Input
          type="date"
          name="due_date"
          label="Due date"
          defaultValue={milestone.due_date ?? ""}
        />
      </div>

      <Textarea
        name="description"
        label="Deliverable notes (optional)"
        rows={2}
        defaultValue={milestone.description}
      />

      <div className="space-y-3 rounded-xl border border-border bg-muted/25 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            Milestone Billing ({currency})
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={
              generatingCheckout ||
              pending ||
              isAmountDirty ||
              !hasPositiveAmount
            }
            onClick={handleGenerateCheckout}
          >
            <IconLinkPlus size={14} stroke={1.75} aria-hidden="true" />
            <span>
              {generatingCheckout ? "Generating…" : "Generate Bachs Link"}
            </span>
          </Button>
        </div>

        {isAmountDirty && (
          <p
            role="status"
            aria-live="polite"
            className="text-xs font-medium text-muted-foreground"
          >
            Save the updated invoice amount before generating a new Bachs link.
          </p>
        )}

        {checkoutResult?.message && (
          <p
            role={checkoutResult.ok ? "status" : "alert"}
            aria-live="polite"
            className={`rounded-lg px-3 py-2 text-xs font-medium ${
              checkoutResult.ok
                ? "bg-primary/20 text-foreground"
                : "border border-destructive/30 bg-destructive/10 text-destructive"
            }`}
          >
            {checkoutResult.message}
          </p>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            type="number"
            step="0.01"
            min="0"
            name="invoice_amount"
            label={`Invoice amount (${currency})`}
            value={invoiceAmount}
            onChange={(e) => handleAmountChange(e.target.value)}
          />
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor={invStatusId}
              className="text-sm font-medium text-foreground"
            >
              Invoice status
            </label>
            <select
              id={invStatusId}
              name="invoice_status"
              defaultValue={milestone.invoice_status}
              className="form-control rounded-xl border border-input bg-background px-4 py-3 text-foreground"
            >
              {invoiceStatuses.map((s) => (
                <option key={s} value={s}>
                  {s === "NONE" ? "No invoice" : formatStatusLabel(s)}
                </option>
              ))}
            </select>
          </div>
        </div>
        <Input
          type="url"
          name="payment_url"
          label="Payment / receipt link (Bachs.io or Stripe)"
          hint="Shown as a Pay Invoice button on the client portal when set."
          value={paymentUrl}
          onChange={(e) => setPaymentUrl(e.target.value)}
        />
      </div>

      <div className="flex justify-end gap-2.5 border-t border-border pt-4">
        <Button type="button" variant="ghost" onClick={onClose}>
          Close
        </Button>
        <Button type="submit" variant="primary" disabled={pending}>
          <IconCheck size={16} stroke={2} aria-hidden="true" />
          <span>{pending ? "Saving…" : "Save Milestone"}</span>
        </Button>
      </div>
    </form>
  );
}

export function TaskEditDialog({
  task,
  milestones,
  open,
  onClose,
}: {
  task: AdminTaskOut | null;
  milestones: MilestoneOut[];
  open: boolean;
  onClose: () => void;
}) {
  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      lightDismiss={false}
      title={task ? `Edit Task: ${task.title}` : "Edit Task"}
      description="Assign milestone, priority, visibility on the Client Portal, and internal notes."
    >
      {open && task && (
        <TaskEditForm
          key={task.id}
          task={task}
          milestones={milestones}
          onClose={onClose}
        />
      )}
    </ModalDialog>
  );
}

function TaskEditForm({
  task,
  milestones,
  onClose,
}: {
  task: AdminTaskOut;
  milestones: MilestoneOut[];
  onClose: () => void;
}) {
  const statusId = useId();
  const priorityId = useId();
  const milestoneId = useId();
  const visibleId = useId();
  const [state, formAction, pending] = useActionState(
    updateTaskAction,
    initialResult,
  );

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="task_id" value={task.id} />

      {state.message && (
        <p
          role={state.ok ? "status" : "alert"}
          aria-live="polite"
          className={`rounded-xl p-3 text-sm font-medium ${
            state.ok
              ? "bg-primary/20 text-foreground"
              : "border border-destructive/30 bg-destructive/10 text-destructive"
          }`}
        >
          {state.message}
        </p>
      )}

      <Input name="title" label="Task title" required defaultValue={task.title} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor={statusId}
            className="text-sm font-medium text-foreground"
          >
            Status
          </label>
          <select
            id={statusId}
            name="status"
            defaultValue={task.status}
            className="form-control rounded-xl border border-input bg-background px-3 py-3 text-sm text-foreground"
          >
            {taskStatuses.map((s) => (
              <option key={s} value={s}>
                {formatStatusLabel(s)}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor={priorityId}
            className="text-sm font-medium text-foreground"
          >
            Priority
          </label>
          <select
            id={priorityId}
            name="priority"
            defaultValue={task.priority}
            className="form-control rounded-xl border border-input bg-background px-3 py-3 text-sm text-foreground"
          >
            {taskPriorities.map((p) => (
              <option key={p} value={p}>
                {formatStatusLabel(p)}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor={milestoneId}
            className="text-sm font-medium text-foreground"
          >
            Milestone
          </label>
          <select
            id={milestoneId}
            name="milestone_id"
            defaultValue={task.milestone_id ?? ""}
            className="form-control rounded-xl border border-input bg-background px-3 py-3 text-sm text-foreground"
          >
            <option value="">Unassigned</option>
            {milestones.map((ms) => (
              <option key={ms.id} value={ms.id}>
                {ms.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      <Textarea
        name="description"
        label="Client-facing description (optional)"
        rows={2}
        defaultValue={task.description}
      />

      <Textarea
        name="internal_notes"
        label="Private engineering notes (never exposed to clients)"
        rows={2}
        defaultValue={task.internal_notes}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:items-center">
        <Input
          type="date"
          name="due_date"
          label="Due date (optional)"
          defaultValue={task.due_date ?? ""}
        />
        <label
          htmlFor={visibleId}
          className="flex cursor-pointer items-center gap-2.5 pt-4 text-sm font-medium text-foreground"
        >
          <input
            type="checkbox"
            id={visibleId}
            name="is_client_visible"
            defaultChecked={task.is_client_visible}
            className="size-4 accent-secondary"
          />
          <span>Visible on Client Portal</span>
        </label>
      </div>

      <div className="flex justify-end gap-2.5 border-t border-border pt-4">
        <Button type="button" variant="ghost" onClick={onClose}>
          Close
        </Button>
        <Button type="submit" variant="primary" disabled={pending}>
          <IconCheck size={16} stroke={2} aria-hidden="true" />
          <span>{pending ? "Saving…" : "Save Task"}</span>
        </Button>
      </div>
    </form>
  );
}
