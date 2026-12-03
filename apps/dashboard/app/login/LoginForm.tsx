"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import {
  IconArrowRight,
  IconBolt,
  IconKey,
  IconMail,
  IconSparkles,
} from "@tabler/icons-react";
import { Button, Card, Input } from "@lerhem/ui";
import {
  confirmPasswordResetAction,
  loginWithPasswordAction,
  requestPasswordResetAction,
  verifyMagicInviteAction,
  type AuthFormState,
} from "@/app/actions/auth";

const initialState: AuthFormState = {};

export default function LoginForm({
  magicToken,
  resetToken,
  sessionExpired = false,
}: {
  magicToken?: string;
  resetToken?: string;
  sessionExpired?: boolean;
}) {
  const [forgotOpen, setForgotOpen] = useState(false);
  const [pwState, pwAction, pwPending] = useActionState(
    loginWithPasswordAction,
    initialState,
  );
  const [magicState, magicAction, magicPending] = useActionState(
    verifyMagicInviteAction,
    initialState,
  );
  const [resetReqState, resetReqAction, resetReqPending] = useActionState(
    requestPasswordResetAction,
    initialState,
  );
  const [resetConfState, resetConfAction, resetConfPending] = useActionState(
    confirmPasswordResetAction,
    initialState,
  );

  if (resetToken) {
    return (
      <Card className="w-full max-w-md space-y-6 p-8">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-lg bg-foreground text-background shadow-xs">
              <IconBolt
                size={18}
                stroke={2}
                className="text-primary"
                aria-hidden="true"
              />
            </span>
            <span className="font-heading text-lg font-bold tracking-tight text-foreground">
              leRhem
            </span>
          </div>
          <h1 className="font-heading text-3xl font-bold text-foreground">
            Choose a new password
          </h1>
          <p className="text-sm text-muted-foreground">
            Updating your password will sign out all other active sessions.
          </p>
        </div>

        {resetConfState.success ? (
          <div className="space-y-4">
            <p
              role="status"
              aria-live="polite"
              className="rounded-xl bg-primary/20 p-3.5 text-sm font-medium text-foreground"
            >
              {resetConfState.success}
            </p>
            <Link
              href="/login"
              className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-foreground px-4 py-2.5 text-sm font-semibold text-background hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Sign in with new password
            </Link>
          </div>
        ) : (
          <form action={resetConfAction} method="POST" className="space-y-4">
            {resetConfState.error && (
              <p
                role="alert"
                aria-live="polite"
                className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm font-medium text-destructive"
              >
                {resetConfState.error}
              </p>
            )}
            <input type="hidden" name="token" value={resetToken} />
            <Input
              type="password"
              name="new_password"
              label="New password"
              autoComplete="new-password"
              minLength={8}
              required
            />
            <Input
              type="password"
              name="confirm_password"
              label="Confirm password"
              autoComplete="new-password"
              minLength={8}
              required
            />
            <Button
              type="submit"
              variant="primary"
              size="lg"
              disabled={resetConfPending}
              className="w-full"
            >
              <IconKey size={18} stroke={1.75} aria-hidden="true" />
              <span>
                {resetConfPending ? "Updating password…" : "Update Password"}
              </span>
            </Button>
          </form>
        )}
      </Card>
    );
  }

  if (magicToken) {
    return (
      <Card className="w-full max-w-md space-y-6 p-8">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-lg bg-foreground text-background shadow-xs">
              <IconBolt
                size={18}
                stroke={2}
                className="text-primary"
                aria-hidden="true"
              />
            </span>
            <span className="font-heading text-lg font-bold tracking-tight text-foreground">
              leRhem
            </span>
          </div>
          <h1 className="font-heading text-3xl font-bold text-foreground">
            Accept your portal invite
          </h1>
          <p className="text-sm text-muted-foreground">
            Continue directly into your project workspace, or optionally set a
            password for future sign-ins.
          </p>
        </div>

        <form action={magicAction} method="POST" className="space-y-5">
          {magicState.error && (
            <p
              role="alert"
              aria-live="polite"
              className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm font-medium text-destructive"
            >
              {magicState.error}
            </p>
          )}
          <input type="hidden" name="token" value={magicToken} />
          <Input
            type="password"
            name="password"
            label="Optional password (8+ characters)"
            autoComplete="new-password"
            minLength={8}
            hint="Leave blank if you prefer signing in via magic links."
          />
          <Button
            type="submit"
            variant="primary"
            size="lg"
            disabled={magicPending}
            className="w-full"
          >
            <IconSparkles size={18} stroke={1.75} aria-hidden="true" />
            <span>
              {magicPending ? "Activating portal…" : "Enter Client Portal"}
            </span>
          </Button>
        </form>
      </Card>
    );
  }

  return (
    <div className="flex w-full max-w-md flex-col gap-6">
      <Card className="space-y-6 p-8">
        <div className="space-y-2.5">
          <div className="inline-flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-lg bg-foreground text-background shadow-xs">
              <IconBolt
                size={18}
                stroke={2}
                className="text-primary"
                aria-hidden="true"
              />
            </span>
            <span className="font-heading text-lg font-bold tracking-tight text-foreground">
              leRhem
            </span>
          </div>
          <h1
            id="password-signin-heading"
            className="font-heading text-3xl font-bold text-foreground"
          >
            Sign in to workspace
          </h1>
          <p className="text-sm text-muted-foreground">
            Invite-only access for leRhem Admin and active project clients.
          </p>
        </div>

        <form
          action={pwAction}
          method="POST"
          aria-labelledby="password-signin-heading"
          className="space-y-5"
        >
          {sessionExpired && !pwState.error && (
            <p
              role="status"
              aria-live="polite"
              className="rounded-xl border border-border bg-muted/50 p-3 text-xs font-medium text-muted-foreground"
            >
              Your session expired or was revoked. Please sign in again.
            </p>
          )}
          {pwState.error && (
            <p
              role="alert"
              aria-live="polite"
              className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm font-medium text-destructive"
            >
              {pwState.error}
            </p>
          )}
          <Input
            type="email"
            name="email"
            label="Email address"
            autoComplete="email"
            identifierField
            enterKeyHint="next"
            required
          />
          <Input
            type="password"
            name="password"
            label="Password"
            autoComplete="current-password"
            enterKeyHint="done"
            required
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <input
                type="checkbox"
                id="login-remember-me"
                name="remember_me"
                defaultChecked
                className="size-4 accent-secondary"
              />
              <label
                htmlFor="login-remember-me"
                className="cursor-pointer text-sm text-muted-foreground"
              >
                Keep me signed in for 14 days
              </label>
            </div>
            <button
              type="button"
              aria-expanded={forgotOpen}
              onClick={() => setForgotOpen((prev) => !prev)}
              className="rounded-md px-1.5 py-1 text-xs font-medium text-secondary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {forgotOpen ? "Hide password reset" : "Forgot password?"}
            </button>
          </div>
          <Button
            type="submit"
            variant="primary"
            size="lg"
            disabled={pwPending}
            className="w-full"
          >
            <span>{pwPending ? "Signing in…" : "Sign in"}</span>
            <IconArrowRight size={18} stroke={2} aria-hidden="true" />
          </Button>
        </form>

        {forgotOpen && (
          <form
            action={resetReqAction}
            method="POST"
            className="space-y-3 border-t border-border pt-4"
          >
            <p className="text-xs font-medium text-muted-foreground">
              Enter your email to receive a 60-minute password reset link.
            </p>
            {resetReqState.error && (
              <p
                role="alert"
                aria-live="polite"
                className="rounded-xl border border-destructive/40 bg-destructive/10 p-2.5 text-xs font-medium text-destructive"
              >
                {resetReqState.error}
              </p>
            )}
            {resetReqState.success && (
              <p
                role="status"
                aria-live="polite"
                className="rounded-xl bg-primary/20 p-2.5 text-xs font-medium text-foreground"
              >
                {resetReqState.success}
              </p>
            )}
            <Input
              type="email"
              name="email"
              label="Account email"
              autoComplete="email"
              identifierField
              required
            />
            <Button
              type="submit"
              variant="outline"
              size="md"
              disabled={resetReqPending}
              className="w-full"
            >
              <IconMail size={16} stroke={1.75} aria-hidden="true" />
              <span>
                {resetReqPending ? "Sending link…" : "Send reset link"}
              </span>
            </Button>
          </form>
        )}
      </Card>

      <Card className="space-y-4 p-6">
        <h2
          id="invite-code-heading"
          className="font-heading text-lg font-semibold text-foreground"
        >
          Have an invitation token?
        </h2>
        <form
          action={magicAction}
          method="POST"
          aria-labelledby="invite-code-heading"
          className="space-y-4"
        >
          {magicState.error && (
            <p
              role="alert"
              aria-live="polite"
              className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs font-medium text-destructive"
            >
              {magicState.error}
            </p>
          )}
          <Input
            type="text"
            name="token"
            label="Invitation token"
            identifierField
            autoComplete="one-time-code"
            required
          />
          <Button
            type="submit"
            variant="outline"
            size="md"
            disabled={magicPending}
            className="w-full"
          >
            <IconSparkles size={16} stroke={1.75} aria-hidden="true" />
            <span>
              {magicPending ? "Verifying…" : "Redeem invitation"}
            </span>
          </Button>
        </form>
      </Card>
    </div>
  );
}
