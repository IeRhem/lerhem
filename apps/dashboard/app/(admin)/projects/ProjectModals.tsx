"use client";

import { useActionState, useState } from "react";
import {
  IconCheck,
  IconCopy,
  IconPlus,
  IconSend,
} from "@tabler/icons-react";
import type { ClientOrganizationOut } from "@lerhem/api-client";
import { Button, Input, ModalDialog, Textarea } from "@lerhem/ui";
import {
  createClientOrgAction,
  createProjectAction,
  issueClientInviteAction,
  type ActionResult,
} from "@/app/actions/admin";

const initialResult: ActionResult = { ok: false };
const currencies = ["USD", "NGN", "EUR", "GBP", "USDC"] as const;

export interface ProjectModalsProps {
  clients: ClientOrganizationOut[];
  clientModalOpen: boolean;
  onCloseClientModal: () => void;
  inviteModalOpen: boolean;
  onCloseInviteModal: () => void;
  projectModalOpen: boolean;
  onCloseProjectModal: () => void;
}

export default function ProjectModals({
  clients,
  clientModalOpen,
  onCloseClientModal,
  inviteModalOpen,
  onCloseInviteModal,
  projectModalOpen,
  onCloseProjectModal,
}: ProjectModalsProps) {
  const [copied, setCopied] = useState(false);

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

  async function handleCopyInvite(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <>
      {/* New Client Modal */}
      <ModalDialog
        open={clientModalOpen}
        onClose={onCloseClientModal}
        title="New Client Organization"
        description="Create a scoped client workspace with preferred billing currency."
      >
        <form action={clientAction} method="POST" className="space-y-5">
          {clientState.message && (
            <p
              role={clientState.ok ? "status" : "alert"}
              aria-live="polite"
              className={`rounded-xl p-3 text-sm font-medium ${
                clientState.ok
                  ? "bg-primary/20 text-foreground"
                  : "border border-destructive/30 bg-destructive/10 text-destructive"
              }`}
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
            autoComplete="email"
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
                  <label htmlFor={`cur-${cur}`} className="cursor-pointer text-sm">
                    {cur}
                  </label>
                </div>
              ))}
            </div>
          </fieldset>
          <div className="flex justify-end gap-3">
            <Button type="button" variant="ghost" onClick={onCloseClientModal}>
              Close
            </Button>
            <Button type="submit" variant="primary" disabled={clientPending}>
              <IconPlus size={16} stroke={2} aria-hidden="true" />
              <span>{clientPending ? "Creating…" : "Create Client"}</span>
            </Button>
          </div>
        </form>
      </ModalDialog>

      {/* Invite Client Magic-Link Modal */}
      <ModalDialog
        open={inviteModalOpen}
        onClose={onCloseInviteModal}
        title="Invite Client to Portal"
        description="Generates a 72-hour passwordless Magic Link scoped to their organization."
      >
        <form action={inviteAction} method="POST" className="space-y-5">
          {inviteState.message && (
            <div
              role={inviteState.ok ? "status" : "alert"}
              aria-live="polite"
              className={`space-y-2 rounded-xl border p-4 text-sm ${
                inviteState.ok
                  ? "border-secondary/30 bg-secondary/10"
                  : "border-destructive/30 bg-destructive/10 text-destructive"
              }`}
            >
              <p className="font-medium text-foreground">
                {inviteState.message}
              </p>
              {inviteState.inviteUrl && (
                <div className="space-y-2">
                  <p className="break-all font-mono text-xs text-secondary">
                    {inviteState.inviteUrl}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleCopyInvite(inviteState.inviteUrl!)}
                  >
                    {copied ? (
                      <>
                        <IconCheck size={14} stroke={2} aria-hidden="true" />
                        <span>Copied!</span>
                      </>
                    ) : (
                      <>
                        <IconCopy size={14} stroke={1.75} aria-hidden="true" />
                        <span>Copy Magic Link</span>
                      </>
                    )}
                  </Button>
                </div>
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
            autoComplete="email"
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
            <Button type="button" variant="ghost" onClick={onCloseInviteModal}>
              Close
            </Button>
            <Button type="submit" variant="primary" disabled={invitePending}>
              <IconSend size={16} stroke={1.75} aria-hidden="true" />
              <span>{invitePending ? "Sending…" : "Generate Magic Link"}</span>
            </Button>
          </div>
        </form>
      </ModalDialog>

      {/* New Project Modal */}
      <ModalDialog
        open={projectModalOpen}
        onClose={onCloseProjectModal}
        title="Create Client Project"
        description="Operational project container for milestones, tasks, repos, and billing."
      >
        <form action={projAction} method="POST" className="space-y-5">
          {projState.message && (
            <p
              role={projState.ok ? "status" : "alert"}
              aria-live="polite"
              className={`rounded-xl p-3 text-sm font-medium ${
                projState.ok
                  ? "bg-primary/20 text-foreground"
                  : "border border-destructive/30 bg-destructive/10 text-destructive"
              }`}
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
              onClick={onCloseProjectModal}
            >
              Close
            </Button>
            <Button type="submit" variant="primary" disabled={projPending}>
              <IconPlus size={16} stroke={2} aria-hidden="true" />
              <span>{projPending ? "Creating…" : "Create Project"}</span>
            </Button>
          </div>
        </form>
      </ModalDialog>
    </>
  );
}
