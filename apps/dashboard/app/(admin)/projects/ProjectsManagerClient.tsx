"use client";

import { useActionState, useState } from "react";
import type {
  AdminProjectOut,
  ClientOrganizationOut,
} from "@lerhem/api-client";
import {
  Badge,
  Button,
  Card,
  Input,
  ModalDialog,
  Textarea,
} from "@lerhem/ui";
import {
  createClientOrgAction,
  createMilestoneAction,
  createProjectAction,
  createTaskAction,
  cycleMilestoneStatusAction,
  issueClientInviteAction,
  updateTaskQuickAction,
  type ActionResult,
} from "@/app/actions/admin";

const initialResult: ActionResult = { ok: false };

const nextMilestoneStatus: Record<string, string> = {
  PENDING: "IN_PROGRESS",
  IN_PROGRESS: "COMPLETED",
  COMPLETED: "PENDING",
};

const currencies = ["USD", "NGN", "EUR", "GBP", "USDC"] as const;

export default function ProjectsManagerClient({
  clients,
  projects,
}: {
  clients: ClientOrganizationOut[];
  projects: AdminProjectOut[];
}) {
  const [clientModalOpen, setClientModalOpen] = useState(false);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [projectModalOpen, setProjectModalOpen] = useState(false);

  const [clientState, clientAction, clientPending] = useActionState(
    createClientOrgAction,
    initialResult,
  );
  const [inviteState, inviteAction, invitePending] = useActionState(
    issueClientInviteAction,
    initialResult,
  );
  const [projState, projAction, projPending] = useActionState(
    createProjectAction,
    initialResult,
  );

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap gap-3">
        <Button variant="outline" onClick={() => setClientModalOpen(true)}>
          + New Client Org
        </Button>
        <Button variant="secondary" onClick={() => setInviteModalOpen(true)}>
          Invite Client (Magic Link)
        </Button>
        <Button
          variant="primary"
          onClick={() => setProjectModalOpen(true)}
          disabled={clients.length === 0}
        >
          + New Project
        </Button>
      </div>

      {clients.length === 0 ? (
        <Card className="p-8 text-muted-foreground">
          Create your first Client Organization above to start tracking
          milestones, client-visible tasks, and portal invites.
        </Card>
      ) : projects.length === 0 ? (
        <Card className="p-8 text-muted-foreground">
          You have {clients.length} client organization(s) registered. Click{" "}
          <strong>+ New Project</strong> to create an engagement workspace.
        </Card>
      ) : (
        <div className="space-y-8">
          {projects.map((project) => (
            <Card key={project.id} className="space-y-6 p-6 sm:p-8">
              <div className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary">{project.organization_name}</Badge>
                    <Badge variant="outline">{project.status}</Badge>
                    {project.repo_full_name && (
                      <Badge variant="muted">{project.repo_full_name}</Badge>
                    )}
                  </div>
                  <h2 className="mt-2 font-heading text-2xl font-bold text-foreground">
                    {project.name}
                  </h2>
                  {project.summary && (
                    <p className="mt-1 text-sm text-muted-foreground">
                      {project.summary}
                    </p>
                  )}
                </div>
                <div className="min-w-44 text-right">
                  <span className="text-xs font-semibold text-muted-foreground uppercase">
                    Milestone Progress
                  </span>
                  <p className="font-heading text-3xl font-bold text-foreground">
                    {project.progress_percent}%
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-8 xl:grid-cols-2">
                {/* Milestones */}
                <div className="space-y-4">
                  <h3 className="font-heading text-lg font-semibold text-foreground">
                    Milestones ({project.milestones.length})
                  </h3>
                  <ul className="space-y-2">
                    {project.milestones.map((ms) => (
                      <li
                        key={ms.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/30 px-4 py-3"
                      >
                        <div>
                          <p className="text-sm font-medium text-foreground">
                            {ms.title}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {ms.status}
                          </p>
                        </div>
                        <form action={cycleMilestoneStatusAction}>
                          <input
                            type="hidden"
                            name="milestone_id"
                            value={ms.id}
                          />
                          <input
                            type="hidden"
                            name="next_status"
                            value={
                              nextMilestoneStatus[ms.status] ?? "IN_PROGRESS"
                            }
                          />
                          <Button type="submit" variant="outline" size="sm">
                            Mark {nextMilestoneStatus[ms.status] ?? "Next"}
                          </Button>
                        </form>
                      </li>
                    ))}
                  </ul>

                  <form
                    action={createMilestoneAction}
                    className="flex flex-col gap-3 sm:flex-row sm:items-end"
                  >
                    <input type="hidden" name="project_id" value={project.id} />
                    <div className="flex-1">
                      <Input
                        name="title"
                        label="Add milestone"
                        required
                      />
                    </div>
                    <Button type="submit" variant="outline" size="md">
                      Add
                    </Button>
                  </form>
                </div>

                {/* Tasks with client_visible toggle */}
                <div className="space-y-4">
                  <h3 className="font-heading text-lg font-semibold text-foreground">
                    Tasks ({project.tasks.length})
                  </h3>
                  <ul className="space-y-2.5">
                    {project.tasks.map((task) => (
                      <li
                        key={task.id}
                        className="space-y-2 rounded-xl border border-border bg-background p-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-medium text-foreground">
                              {task.title}
                            </p>
                            {task.internal_notes && (
                              <p className="mt-0.5 text-xs text-muted-foreground">
                                Internal note: {task.internal_notes}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Badge
                              variant={
                                task.is_client_visible ? "primary" : "muted"
                              }
                            >
                              {task.is_client_visible
                                ? "Client visible"
                                : "Private dev task"}
                            </Badge>
                            <Badge variant="outline">{task.status}</Badge>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <form action={updateTaskQuickAction}>
                            <input
                              type="hidden"
                              name="task_id"
                              value={task.id}
                            />
                            <input
                              type="hidden"
                              name="is_client_visible"
                              value={String(!task.is_client_visible)}
                            />
                            <Button type="submit" variant="ghost" size="sm">
                              {task.is_client_visible
                                ? "Hide from client"
                                : "Show on client portal"}
                            </Button>
                          </form>

                          <form action={updateTaskQuickAction}>
                            <input
                              type="hidden"
                              name="task_id"
                              value={task.id}
                            />
                            <input
                              type="hidden"
                              name="status"
                              value={
                                task.status === "DONE" ? "IN_PROGRESS" : "DONE"
                              }
                            />
                            <Button type="submit" variant="outline" size="sm">
                              {task.status === "DONE" ? "Reopen" : "Mark Done"}
                            </Button>
                          </form>
                        </div>

                        {task.comments.length > 0 && (
                          <div className="mt-2 space-y-1 border-t border-border pt-2 text-xs text-muted-foreground">
                            {task.comments.map((c) => (
                              <p key={c.id}>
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
                          className="text-sm font-medium text-foreground"
                        >
                          Visible on Client Portal
                        </label>
                      </div>
                      <Button type="submit" variant="secondary" size="sm">
                        Add Task
                      </Button>
                    </div>
                  </form>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* New Client Modal */}
      <ModalDialog
        open={clientModalOpen}
        onClose={() => setClientModalOpen(false)}
        title="New Client Organization"
        description="Create a scoped client workspace with preferred billing currency."
      >
        <form action={clientAction} method="POST" className="space-y-5">
          {clientState.message && (
            <p
              role="status"
              aria-live="polite"
              className="rounded-xl bg-muted p-3 text-sm font-medium"
            >
              {clientState.message}
            </p>
          )}
          <Input name="name" label="Organization name" required />
          <Input
            name="slug"
            label="Organization slug"
            identifierField
            hint="e.g. koboflow"
            required
          />
          <Input
            type="email"
            name="billing_email"
            label="Billing email"
            identifierField
          />
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-foreground">
              Billing currency
            </legend>
            <div className="flex flex-wrap gap-3">
              {currencies.map((cur, idx) => (
                <div key={cur} className="flex items-center gap-1.5">
                  <input
                    type="radio"
                    id={`cur-${cur}`}
                    name="currency"
                    value={cur}
                    defaultChecked={idx === 0}
                    className="size-4 accent-secondary"
                  />
                  <label htmlFor={`cur-${cur}`} className="text-sm">
                    {cur}
                  </label>
                </div>
              ))}
            </div>
          </fieldset>
          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setClientModalOpen(false)}
            >
              Close
            </Button>
            <Button type="submit" variant="primary" disabled={clientPending}>
              {clientPending ? "Creating…" : "Create Client"}
            </Button>
          </div>
        </form>
      </ModalDialog>

      {/* Invite Client Magic-Link Modal */}
      <ModalDialog
        open={inviteModalOpen}
        onClose={() => setInviteModalOpen(false)}
        title="Invite Client to Portal"
        description="Generates a 72-hour passwordless Magic Link scoped to their organization."
      >
        <form action={inviteAction} method="POST" className="space-y-5">
          {inviteState.message && (
            <div
              role="status"
              aria-live="polite"
              className="space-y-2 rounded-xl border border-secondary/30 bg-secondary/10 p-4 text-sm"
            >
              <p className="font-medium text-foreground">
                {inviteState.message}
              </p>
              {inviteState.inviteUrl && (
                <p className="break-all font-mono text-xs text-secondary">
                  {inviteState.inviteUrl}
                </p>
              )}
            </div>
          )}
          <Input
            name="full_name"
            label="Client stakeholder name"
            autoComplete="name"
            required
          />
          <Input
            type="email"
            name="email"
            label="Client email"
            identifierField
            required
          />
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="invite-org-select"
              className="text-sm font-medium text-foreground"
            >
              Client organization
            </label>
            <select
              id="invite-org-select"
              name="organization_id"
              className="form-control rounded-xl border border-input bg-background px-4 py-3 text-foreground"
            >
              {clients.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name} ({org.currency})
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setInviteModalOpen(false)}
            >
              Close
            </Button>
            <Button type="submit" variant="primary" disabled={invitePending}>
              {invitePending ? "Sending…" : "Generate Magic Link"}
            </Button>
          </div>
        </form>
      </ModalDialog>

      {/* New Project Modal */}
      <ModalDialog
        open={projectModalOpen}
        onClose={() => setProjectModalOpen(false)}
        title="Create Client Project"
        description="Operational project container for milestones, tasks, repos, and billing."
      >
        <form action={projAction} method="POST" className="space-y-5">
          {projState.message && (
            <p
              role="status"
              aria-live="polite"
              className="rounded-xl bg-muted p-3 text-sm font-medium"
            >
              {projState.message}
            </p>
          )}
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="proj-org-select"
              className="text-sm font-medium text-foreground"
            >
              Client organization
            </label>
            <select
              id="proj-org-select"
              name="organization_id"
              required
              className="form-control rounded-xl border border-input bg-background px-4 py-3 text-foreground"
            >
              {clients.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name}
                </option>
              ))}
            </select>
          </div>
          <Input name="name" label="Project name" required />
          <Input
            name="slug"
            label="Project slug"
            identifierField
            hint="e.g. koboflow-core"
            required
          />
          <Input
            name="repo_full_name"
            label="GitHub repository (optional)"
            identifierField
            hint="e.g. IeRhem/koboflow"
          />
          <Textarea name="summary" label="Project scope summary" rows={3} />
          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setProjectModalOpen(false)}
            >
              Close
            </Button>
            <Button type="submit" variant="primary" disabled={projPending}>
              {projPending ? "Creating…" : "Create Project"}
            </Button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
