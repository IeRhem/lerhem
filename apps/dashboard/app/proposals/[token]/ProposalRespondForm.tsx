"use client";

import { useActionState, useState } from "react";
import { IconCheck, IconX } from "@tabler/icons-react";
import { Button, Input, Textarea } from "@lerhem/ui";
import {
  respondToProposalAction,
  type BillingActionResult,
} from "@/app/actions/billing";

const initialState: BillingActionResult = { ok: false };

export default function ProposalRespondForm({
  publicToken,
  defaultName,
}: {
  publicToken: string;
  defaultName: string;
}) {
  const [decision, setDecision] = useState<"ACCEPTED" | "DECLINED">("ACCEPTED");
  const [state, action, pending] = useActionState(
    respondToProposalAction,
    initialState,
  );

  if (state.ok) {
    return (
      <div
        role="status"
        className="rounded-xl border border-secondary/30 bg-secondary/10 p-4 text-sm font-medium text-foreground"
      >
        {state.message}
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="public_token" value={publicToken} />
      <input type="hidden" name="decision" value={decision} />

      {state.message && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {state.message}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setDecision("ACCEPTED")}
          className={`inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-4 py-2 text-sm font-medium transition-colors ${
            decision === "ACCEPTED"
              ? "border-foreground bg-foreground text-background"
              : "border-border bg-background text-muted-foreground hover:text-foreground"
          }`}
        >
          <IconCheck size={16} aria-hidden="true" />
          <span>Accept Proposal</span>
        </button>
        <button
          type="button"
          onClick={() => setDecision("DECLINED")}
          className={`inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-4 py-2 text-sm font-medium transition-colors ${
            decision === "DECLINED"
              ? "border-destructive bg-destructive text-destructive-foreground"
              : "border-border bg-background text-muted-foreground hover:text-foreground"
          }`}
        >
          <IconX size={16} aria-hidden="true" />
          <span>Request Changes / Decline</span>
        </button>
      </div>

      {decision === "ACCEPTED" && (
        <Input
          name="signer_name"
          label="Full name (electronic signature)"
          defaultValue={defaultName}
          required
        />
      )}

      <Textarea
        name="feedback"
        label={
          decision === "ACCEPTED"
            ? "Notes or kickoff preferences (optional)"
            : "Feedback or requested changes"
        }
        rows={3}
      />

      <Button type="submit" variant="primary" disabled={pending}>
        {pending
          ? "Submitting…"
          : decision === "ACCEPTED"
            ? "Sign & Accept Proposal"
            : "Submit Response"}
      </Button>
    </form>
  );
}
