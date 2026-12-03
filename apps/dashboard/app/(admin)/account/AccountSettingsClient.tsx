"use client";

import { useActionState, useState } from "react";
import { IconCheck, IconLock, IconUserCog } from "@tabler/icons-react";
import type { SessionOut, UserOut } from "@lerhem/api-client";
import { Button, Card, Input, ThemeToggle } from "@lerhem/ui";
import {
  changePasswordAction,
  updateAccountProfileAction,
  type AuthFormState,
} from "@/app/actions/auth";
import { StatusBadge } from "@/components/StatusBadge";
import ActiveSessionsPanel from "./ActiveSessionsPanel";

const initialState: AuthFormState = {};

function computeInitials(value: string): string {
  const parts = value.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return value.trim().slice(0, 2).toUpperCase() || "LR";
}

export default function AccountSettingsClient({
  user,
  sessions,
}: {
  user: UserOut;
  sessions: SessionOut[];
}) {
  const [fullName, setFullName] = useState(user.full_name);
  const [email, setEmail] = useState(user.email);

  const [profileState, profileAction, profilePending] = useActionState(
    updateAccountProfileAction,
    initialState,
  );
  const [pwState, pwAction, pwPending] = useActionState(
    changePasswordAction,
    initialState,
  );

  const displayName = fullName.trim() || email.trim() || user.email;

  return (
    <div className="w-full space-y-6">
      {/* Identity Summary Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-5 shadow-xs">
        <div className="flex min-w-0 items-center gap-3.5">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-border/70 bg-primary/35 font-heading text-base font-bold text-foreground">
            {computeInitials(displayName)}
          </span>
          <div className="min-w-0">
            <p className="truncate font-heading text-lg font-bold text-foreground">
              {displayName}
            </p>
            <p className="truncate text-sm text-muted-foreground">
              {email.trim() || user.email}
            </p>
          </div>
        </div>
        <StatusBadge
          tone="secondary"
          icon={<IconUserCog size={13} stroke={2} aria-hidden="true" />}
        >
          Admin
        </StatusBadge>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="min-w-0 p-6 sm:p-8">
          <div className="flex items-start gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
              <IconUserCog size={18} stroke={1.75} aria-hidden="true" />
            </span>
            <div>
              <h2
                id="account-profile-heading"
                className="font-heading text-xl font-bold text-foreground"
              >
                Profile Details
              </h2>
              <p className="mt-0.5 text-sm text-muted-foreground">
                Your display name and sign-in email address.
              </p>
            </div>
          </div>

          <form
            action={profileAction}
            method="POST"
            aria-labelledby="account-profile-heading"
            className="mt-6 space-y-5"
          >
            {profileState.error && (
              <p
                role="alert"
                aria-live="polite"
                className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm font-medium text-destructive"
              >
                {profileState.error}
              </p>
            )}
            {profileState.success && (
              <p
                role="status"
                aria-live="polite"
                className="rounded-xl bg-primary/20 p-3 text-sm font-medium text-foreground"
              >
                {profileState.success}
              </p>
            )}

            <Input
              name="full_name"
              label="Full name"
              value={fullName}
              onChange={(e) => setFullName(e.currentTarget.value)}
              autoComplete="name"
              required
            />

            <Input
              type="email"
              name="email"
              label="Account email"
              value={email}
              onChange={(e) => setEmail(e.currentTarget.value)}
              autoComplete="email"
              identifierField
              required
            />

            <Button type="submit" variant="primary" disabled={profilePending}>
              <IconCheck size={16} stroke={2} aria-hidden="true" />
              <span>{profilePending ? "Saving…" : "Save Profile"}</span>
            </Button>
          </form>
        </Card>

        <Card className="min-w-0 p-6 sm:p-8">
          <div className="flex items-start gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
              <IconLock size={18} stroke={1.75} aria-hidden="true" />
            </span>
            <div>
              <h2
                id="account-password-heading"
                className="font-heading text-xl font-bold text-foreground"
              >
                Change Password
              </h2>
              <p className="mt-0.5 text-sm text-muted-foreground">
                Update your password (minimum 8 characters).
              </p>
            </div>
          </div>

          <form
            action={pwAction}
            method="POST"
            aria-labelledby="account-password-heading"
            className="mt-6 space-y-5"
          >
            {pwState.error && (
              <p
                role="alert"
                aria-live="polite"
                className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm font-medium text-destructive"
              >
                {pwState.error}
              </p>
            )}
            {pwState.success && (
              <p
                role="status"
                aria-live="polite"
                className="rounded-xl bg-primary/20 p-3 text-sm font-medium text-foreground"
              >
                {pwState.success}
              </p>
            )}

            <Input
              type="password"
              name="current_password"
              label="Current password"
              autoComplete="current-password"
            />

            <Input
              type="password"
              name="new_password"
              label="New password"
              autoComplete="new-password"
              minLength={8}
              required
            />

            <Button type="submit" variant="secondary" disabled={pwPending}>
              <IconLock size={16} stroke={1.75} aria-hidden="true" />
              <span>{pwPending ? "Updating…" : "Update Password"}</span>
            </Button>
          </form>
        </Card>
      </div>

      <Card className="flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-heading text-lg font-bold text-foreground">
            Appearance
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Match your system theme automatically or choose a fixed light or dark
            mode across the workspace.
          </p>
        </div>
        <ThemeToggle variant="segmented" />
      </Card>

      <ActiveSessionsPanel sessions={sessions} />
    </div>
  );
}
