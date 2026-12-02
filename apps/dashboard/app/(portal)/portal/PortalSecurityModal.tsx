"use client";

import { useActionState, useState } from "react";
import { IconCheck, IconKey } from "@tabler/icons-react";
import { Button, Input, ModalDialog } from "@lerhem/ui";
import { changePasswordAction, type AuthFormState } from "@/app/actions/auth";

const initialState: AuthFormState = {};

export default function PortalSecurityModal() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
      >
        <IconKey size={15} stroke={1.75} aria-hidden="true" />
        <span>Password</span>
      </Button>

      <ModalDialog
        open={open}
        onClose={() => setOpen(false)}
        title="Portal Password"
        description="Set or update your portal password so you can sign in directly without requesting a new magic link."
      >
        {open && <PortalPasswordForm onClose={() => setOpen(false)} />}
      </ModalDialog>
    </>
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
          className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm font-medium text-destructive"
        >
          {state.error}
        </p>
      )}
      {state.success && (
        <p
          role="status"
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
