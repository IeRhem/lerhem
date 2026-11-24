"use client";

import { useActionState } from "react";
import { Button, Card, Input } from "@lerhem/ui";
import {
  loginWithPasswordAction,
  verifyMagicInviteAction,
  type AuthFormState,
} from "@/app/actions/auth";

const initialState: AuthFormState = {};

export default function LoginForm({ magicToken }: { magicToken?: string }) {
  const [pwState, pwAction, pwPending] = useActionState(
    loginWithPasswordAction,
    initialState,
  );
  const [magicState, magicAction, magicPending] = useActionState(
    verifyMagicInviteAction,
    initialState,
  );

  if (magicToken) {
    return (
      <Card className="w-full max-w-md space-y-6 p-8">
        <div>
          <p className="text-xs font-semibold tracking-wider text-secondary uppercase">
            Client Invitation
          </p>
          <h1 className="mt-1 font-heading text-3xl font-bold text-foreground">
            Accept your portal invite
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Continue directly into your project workspace, or optionally set a
            password for future sign-ins.
          </p>
        </div>

        <form action={magicAction} method="POST" className="space-y-5">
          {magicState.error && (
            <p
              role="status"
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
            {magicPending ? "Activating portal…" : "Enter Client Portal"}
          </Button>
        </form>
      </Card>
    );
  }

  return (
    <div className="flex w-full max-w-md flex-col gap-6">
      <Card className="space-y-6 p-8">
        <div>
          <p className="font-bitcount text-3xl text-secondary">leRhem</p>
          <h1
            id="password-signin-heading"
            className="mt-2 font-heading text-3xl font-bold text-foreground"
          >
            Sign in to workspace
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Invite-only access for leRhem Admin and active project clients.
          </p>
        </div>

        <form
          action={pwAction}
          method="POST"
          aria-labelledby="password-signin-heading"
          className="space-y-5"
        >
          {pwState.error && (
            <p
              role="status"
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
          <Button
            type="submit"
            variant="primary"
            size="lg"
            disabled={pwPending}
            className="w-full"
          >
            {pwPending ? "Signing in…" : "Sign in"}
          </Button>
        </form>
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
              role="status"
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
            {magicPending ? "Verifying…" : "Redeem invitation"}
          </Button>
        </form>
      </Card>
    </div>
  );
}
