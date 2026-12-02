"use client";

import { useActionState, useId, useState } from "react";
import {
  IconBuilding,
  IconCheck,
  IconClock,
  IconMail,
  IconPencil,
  IconTrash,
  IconUsers,
} from "@tabler/icons-react";
import type { ClientOrganizationOut, InviteOut } from "@lerhem/api-client";
import { Button, Input, ModalDialog, Textarea } from "@lerhem/ui";
import {
  deleteClientOrgAction,
  revokeClientInviteAction,
  updateClientOrgAction,
  type ActionResult,
} from "@/app/actions/admin";
import { StatusBadge } from "@/components/StatusBadge";
import SubmitButton from "@/components/SubmitButton";

const initialResult: ActionResult = { ok: false };
const currencies = ["USD", "NGN", "EUR", "GBP", "USDC"] as const;

function EditClientForm({
  org,
  onDoneEditing,
}: {
  org: ClientOrganizationOut;
  onDoneEditing: () => void;
}) {
  const currencyId = useId();
  const [state, action, pending] = useActionState(
    updateClientOrgAction,
    initialResult,
  );
  const [delState, delAction, delPending] = useActionState(
    deleteClientOrgAction,
    initialResult,
  );
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <div className="space-y-4 rounded-xl border border-border bg-muted/25 p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="font-heading text-sm font-bold text-foreground">
          Edit {org.name}
        </p>
        <button
          type="button"
          onClick={onDoneEditing}
          className="rounded-md px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          Back
        </button>
      </div>

      {(state.message || delState.message) && (
        <p
          role={state.ok || delState.ok ? "status" : "alert"}
          className={`rounded-xl p-3 text-xs font-medium ${
            state.ok || delState.ok
              ? "bg-primary/20 text-foreground"
              : "border border-destructive/30 bg-destructive/10 text-destructive"
          }`}
        >
          {delState.message || state.message}
        </p>
      )}

      <form action={action} className="space-y-3">
        <input type="hidden" name="organization_id" value={org.id} />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input name="name" label="Organization name" required defaultValue={org.name} />
          <Input
            type="email"
            name="billing_email"
            label="Billing email"
            identifierField
            defaultValue={org.billing_email}
          />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input
            type="url"
            name="website"
            label="Website (optional)"
            defaultValue={org.website}
          />
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor={currencyId}
              className="text-sm font-medium text-foreground"
            >
              Currency
            </label>
            <select
              id={currencyId}
              name="currency"
              defaultValue={org.currency}
              className="form-control rounded-xl border border-input bg-background px-3 py-3 text-sm text-foreground"
            >
              {currencies.map((cur) => (
                <option key={cur} value={cur}>
                  {cur}
                </option>
              ))}
            </select>
          </div>
        </div>
        <Textarea
          name="internal_notes"
          label="Private notes"
          rows={2}
          defaultValue={org.internal_notes}
        />

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
            onClick={() => setConfirmDelete((prev) => !prev)}
          >
            <IconTrash size={14} stroke={1.75} aria-hidden="true" />
            <span>Delete org</span>
          </Button>
          <Button type="submit" variant="primary" size="sm" disabled={pending}>
            <IconCheck size={14} stroke={2} aria-hidden="true" />
            <span>{pending ? "Saving…" : "Save Organization"}</span>
          </Button>
        </div>
      </form>

      {confirmDelete && (
        <form
          action={delAction}
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs"
        >
          <input type="hidden" name="organization_id" value={org.id} />
          <span className="font-medium text-destructive">
            Deletes {org.name} and all linked projects.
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
              {delPending ? "Deleting…" : "Confirm"}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

export default function ClientsManagerModal({
  open,
  onClose,
  clients,
  invites,
}: {
  open: boolean;
  onClose: () => void;
  clients: ClientOrganizationOut[];
  invites: InviteOut[];
}) {
  const [editingOrg, setEditingOrg] = useState<ClientOrganizationOut | null>(
    null,
  );
  const [tab, setTab] = useState<"orgs" | "invites">("orgs");
  const [renderedAt] = useState(() => Date.now());
  const orgNameById = new Map(clients.map((c) => [c.id, c.name]));

  return (
    <ModalDialog
      open={open}
      onClose={() => {
        setEditingOrg(null);
        onClose();
      }}
      title="Clients & Portal Invites"
      description="Update organization billing settings or review and revoke pending portal invitations."
      className="max-h-[90dvh] w-[min(52rem,calc(100vw-2rem))] overflow-y-auto"
    >
      <div className="space-y-4">
        <div
          role="group"
          aria-label="Client management views"
          className="inline-flex rounded-xl border border-border bg-muted/40 p-1"
        >
          <button
            type="button"
            aria-pressed={tab === "orgs"}
            onClick={() => {
              setEditingOrg(null);
              setTab("orgs");
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs transition-colors ${
              tab === "orgs"
                ? "bg-card font-semibold text-foreground shadow-xs"
                : "font-medium text-muted-foreground hover:text-foreground"
            }`}
          >
            <IconBuilding size={14} stroke={1.75} aria-hidden="true" />
            <span>Organizations ({clients.length})</span>
          </button>
          <button
            type="button"
            aria-pressed={tab === "invites"}
            onClick={() => {
              setEditingOrg(null);
              setTab("invites");
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs transition-colors ${
              tab === "invites"
                ? "bg-card font-semibold text-foreground shadow-xs"
                : "font-medium text-muted-foreground hover:text-foreground"
            }`}
          >
            <IconUsers size={14} stroke={1.75} aria-hidden="true" />
            <span>Invites ({invites.length})</span>
          </button>
        </div>

        {tab === "orgs" ? (
          editingOrg ? (
            <EditClientForm
              key={editingOrg.id}
              org={editingOrg}
              onDoneEditing={() => setEditingOrg(null)}
            />
          ) : clients.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border p-6 text-sm text-muted-foreground">
              No client organizations registered yet.
            </p>
          ) : (
            <ul className="divide-y divide-border rounded-xl border border-border bg-background">
              {clients.map((org) => (
                <li
                  key={org.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium text-foreground">{org.name}</p>
                      <StatusBadge tone="outline">{org.currency}</StatusBadge>
                    </div>
                    <p className="truncate text-xs text-muted-foreground">
                      {org.billing_email || "No billing email"} · /{org.slug}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setEditingOrg(org)}
                    aria-label={`Edit organization ${org.name}`}
                  >
                    <IconPencil size={13} stroke={1.75} aria-hidden="true" />
                    <span>Edit</span>
                  </Button>
                </li>
              ))}
            </ul>
          )
        ) : invites.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border p-6 text-sm text-muted-foreground">
            No magic-link invitations issued yet.
          </p>
        ) : (
          <ul className="divide-y divide-border rounded-xl border border-border bg-background">
            {invites.map((inv) => {
              const accepted = Boolean(inv.accepted_at);
              const expired =
                !accepted &&
                new Date(inv.expires_at).getTime() <= renderedAt;
              const orgName = inv.organization_id
                ? orgNameById.get(inv.organization_id)
                : undefined;

              return (
                <li
                  key={inv.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground break-all">
                        <IconMail size={14} stroke={1.75} aria-hidden="true" />
                        <span>{inv.email}</span>
                      </span>
                      <StatusBadge
                        tone={
                          accepted
                            ? "primary"
                            : expired
                              ? "destructive"
                              : "secondary"
                        }
                      >
                        {accepted ? "Accepted" : expired ? "Expired" : "Pending"}
                      </StatusBadge>
                    </div>
                    <p className="inline-flex items-center gap-2 text-xs text-muted-foreground">
                      {inv.full_name && <span>{inv.full_name}</span>}
                      {orgName && <span>· {orgName}</span>}
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <IconClock size={12} stroke={1.75} aria-hidden="true" />
                        <span>
                          Expires{" "}
                          {new Date(inv.expires_at).toLocaleDateString("en-GB", {
                            day: "numeric",
                            month: "short",
                          })}
                        </span>
                      </span>
                    </p>
                  </div>

                  {!accepted && (
                    <form action={revokeClientInviteAction}>
                      <input type="hidden" name="invite_id" value={inv.id} />
                      <SubmitButton
                        variant="ghost"
                        size="sm"
                        pendingLabel="Revoking…"
                        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                        aria-label={`Revoke invitation for ${inv.email}`}
                      >
                        <IconTrash size={14} stroke={1.75} aria-hidden="true" />
                        <span>Revoke</span>
                      </SubmitButton>
                    </form>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </ModalDialog>
  );
}
