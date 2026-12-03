"use client";

import { useActionState, useState } from "react";
import {
  IconCheck,
  IconDeviceLaptop,
  IconDeviceMobile,
  IconKey,
  IconLogout,
  IconShieldLock,
  IconTrash,
  IconUserCog,
} from "@tabler/icons-react";
import type { SessionOut, UserOut } from "@lerhem/api-client";
import { Button, Input, ModalDialog } from "@lerhem/ui";
import {
  changePasswordAction,
  revokeOtherSessionsAction,
  revokeSessionAction,
  updateAccountProfileAction,
  type AuthFormState,
} from "@/app/actions/auth";
import { StatusBadge } from "@/components/StatusBadge";
import SubmitButton from "@/components/SubmitButton";
import { formatUtcDateTime } from "@/lib/formatters";

const initialState: AuthFormState = {};

type AccountTab = "profile" | "password" | "sessions";

export default function PortalSecurityModal({
  user,
  sessions,
}: {
  user: UserOut;
  sessions: SessionOut[];
}) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<AccountTab>("profile");

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
      >
        <IconUserCog size={15} stroke={1.75} aria-hidden="true" />
        <span>Account &amp; Security</span>
      </Button>

      <ModalDialog
        open={open}
        onClose={() => setOpen(false)}
        title="Account & Security"
        description="Manage your portal contact details, password, and active signed-in devices."
      >
        {open && (
          <div className="space-y-5">
            <div
              role="tablist"
              aria-label="Account sections"
              className="grid grid-cols-3 gap-1 rounded-xl border border-border bg-muted/40 p-1 text-xs"
            >
              <button
                type="button"
                role="tab"
                aria-selected={tab === "profile"}
                onClick={() => setTab("profile")}
                className={`inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition-colors ${
                  tab === "profile"
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <IconUserCog size={14} stroke={1.75} aria-hidden="true" />
                <span>Profile</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "password"}
                onClick={() => setTab("password")}
                className={`inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition-colors ${
                  tab === "password"
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <IconKey size={14} stroke={1.75} aria-hidden="true" />
                <span>Password</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "sessions"}
                onClick={() => setTab("sessions")}
                className={`inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition-colors ${
                  tab === "sessions"
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <IconShieldLock size={14} stroke={1.75} aria-hidden="true" />
                <span>Sessions ({sessions.length})</span>
              </button>
            </div>

            {tab === "profile" && (
              <PortalProfileForm user={user} onClose={() => setOpen(false)} />
            )}
            {tab === "password" && (
              <PortalPasswordForm onClose={() => setOpen(false)} />
            )}
            {tab === "sessions" && (
              <PortalSessionsPanel
                sessions={sessions}
                onClose={() => setOpen(false)}
              />
            )}
          </div>
        )}
      </ModalDialog>
    </>
  );
}

function PortalProfileForm({
  user,
  onClose,
}: {
  user: UserOut;
  onClose: () => void;
}) {
  const [state, action, pending] = useActionState(
    updateAccountProfileAction,
    initialState,
  );

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="avatar_url" value={user.avatar_url || ""} />

      {state.error && (
        <p
          role="alert"
          aria-live="polite"
          className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm font-medium text-destructive"
        >
          {state.error}
        </p>
      )}
      {state.success && (
        <p
          role="status"
          aria-live="polite"
          className="rounded-xl bg-primary/20 p-3 text-sm font-medium text-foreground"
        >
          {state.success}
        </p>
      )}

      <Input
        name="full_name"
        label="Full name"
        required
        defaultValue={user.full_name}
        autoComplete="name"
      />
      <Input
        type="email"
        name="email"
        label="Email address"
        required
        identifierField
        defaultValue={user.email}
        autoComplete="email"
      />

      <div className="flex justify-end gap-2.5 pt-2">
        <Button type="button" variant="ghost" onClick={onClose}>
          Close
        </Button>
        <Button type="submit" variant="primary" disabled={pending}>
          <IconCheck size={16} stroke={2} aria-hidden="true" />
          <span>{pending ? "Saving…" : "Save Profile"}</span>
        </Button>
      </div>
    </form>
  );
}

function PortalPasswordForm({ onClose }: { onClose: () => void }) {
  const [state, action, pending] = useActionState(
    changePasswordAction,
    initialState,
  );

  return (
    <form action={action} className="space-y-4">
      {state.error && (
        <p
          role="alert"
          aria-live="polite"
          className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm font-medium text-destructive"
        >
          {state.error}
        </p>
      )}
      {state.success && (
        <p
          role="status"
          aria-live="polite"
          className="rounded-xl bg-primary/20 p-3 text-sm font-medium text-foreground"
        >
          {state.success}
        </p>
      )}

      <Input
        type="password"
        name="current_password"
        label="Current password (optional for first-time setup)"
        hint="Leave blank if you only signed in using an email magic link."
        autoComplete="current-password"
      />
      <Input
        type="password"
        name="new_password"
        label="New password"
        required
        minLength={8}
        hint="At least 8 characters."
        autoComplete="new-password"
      />

      <div className="flex justify-end gap-2.5 pt-2">
        <Button type="button" variant="ghost" onClick={onClose}>
          Close
        </Button>
        <Button type="submit" variant="primary" disabled={pending}>
          <IconCheck size={16} stroke={2} aria-hidden="true" />
          <span>{pending ? "Updating…" : "Save Password"}</span>
        </Button>
      </div>
    </form>
  );
}

function PortalSessionsPanel({
  sessions,
  onClose,
}: {
  sessions: SessionOut[];
  onClose: () => void;
}) {
  const [revokeOthersState, revokeOthersAction, revokeOthersPending] =
    useActionState(revokeOtherSessionsAction, initialState);
  const otherCount = sessions.filter((s) => !s.is_current).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground tabular-nums">
          {sessions.length} active{" "}
          {sessions.length === 1 ? "session" : "sessions"}
        </p>
        {otherCount > 0 && (
          <form action={revokeOthersAction}>
            <SubmitButton
              variant="outline"
              size="sm"
              disabled={revokeOthersPending}
              pendingLabel="Signing out…"
            >
              <IconLogout size={14} stroke={1.75} aria-hidden="true" />
              <span>Sign out other devices ({otherCount})</span>
            </SubmitButton>
          </form>
        )}
      </div>

      {revokeOthersState.error && (
        <p
          role="alert"
          aria-live="polite"
          className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs font-medium text-destructive"
        >
          {revokeOthersState.error}
        </p>
      )}
      {revokeOthersState.success && (
        <p
          role="status"
          aria-live="polite"
          className="rounded-xl bg-primary/20 p-3 text-xs font-medium text-foreground"
        >
          {revokeOthersState.success}
        </p>
      )}

      {sessions.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-4 text-xs text-muted-foreground">
          No active session records found.
        </p>
      ) : (
        <ul className="max-h-72 divide-y divide-border overflow-y-auto rounded-xl border border-border bg-muted/20">
          {sessions.map((session) => {
            const isMobileOrTablet =
              session.device_type === "MOBILE" ||
              session.device_type === "TABLET";

            return (
              <li
                key={session.id}
                className="flex items-start justify-between gap-3 px-4 py-3 text-xs"
              >
                <div className="flex min-w-0 items-start gap-2.5">
                  <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-card text-foreground">
                    {isMobileOrTablet ? (
                      <IconDeviceMobile
                        size={15}
                        stroke={1.75}
                        aria-hidden="true"
                      />
                    ) : (
                      <IconDeviceLaptop
                        size={15}
                        stroke={1.75}
                        aria-hidden="true"
                      />
                    )}
                  </span>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold text-foreground break-words">
                        {session.device_label}
                      </span>
                      {session.is_current && (
                        <StatusBadge tone="primary">Current</StatusBadge>
                      )}
                    </div>
                    <p className="text-muted-foreground tabular-nums">
                      {session.ip_address || "IP unavailable"} · Last active{" "}
                      {formatUtcDateTime(session.last_active_at)}
                    </p>
                  </div>
                </div>

                {!session.is_current && (
                  <form action={revokeSessionAction}>
                    <input
                      type="hidden"
                      name="session_id"
                      value={session.id}
                    />
                    <SubmitButton
                      variant="ghost"
                      size="sm"
                      pendingLabel="…"
                      aria-label={`Revoke session ${session.device_label}`}
                      className="min-h-8 px-2 text-destructive hover:bg-destructive/10 hover:text-destructive"
                    >
                      <IconTrash size={14} stroke={1.75} aria-hidden="true" />
                    </SubmitButton>
                  </form>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <div className="flex justify-end pt-1">
        <Button type="button" variant="ghost" onClick={onClose}>
          Close
        </Button>
      </div>
    </div>
  );
}
