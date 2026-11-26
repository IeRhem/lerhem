"use client";

import { useActionState, useState } from "react";
import type { UserOut } from "@lerhem/api-client";
import { Button, Card, Input } from "@lerhem/ui";
import {
  changePasswordAction,
  updateAccountProfileAction,
  type AuthFormState,
} from "@/app/actions/auth";

const initialState: AuthFormState = {};

export default function AccountSettingsClient({ user }: { user: UserOut }) {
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

  return (
    <div className="grid max-w-4xl grid-cols-1 gap-8 lg:grid-cols-2">
      <Card className="min-w-0 p-6 sm:p-8">
        <h2
          id="account-profile-heading"
          className="font-heading text-xl font-bold text-foreground"
        >
          Profile Details
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Your display name and sign-in email address.
        </p>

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
            {profilePending ? "Saving…" : "Save Profile"}
          </Button>
        </form>
      </Card>

      <Card className="min-w-0 p-6 sm:p-8">
        <h2
          id="account-password-heading"
          className="font-heading text-xl font-bold text-foreground"
        >
          Change Password
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Update your password (minimum 8 characters).
        </p>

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
            {pwPending ? "Updating…" : "Update Password"}
          </Button>
        </form>
      </Card>
    </div>
  );
}
