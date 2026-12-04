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
  const [signerName, setSignerName] = useState(defaultName);
  const [feedback, setFeedback] = useState("");
  const [errorDismissed, setErrorDismissed] = useState(false);

  const [state, action, pending] = useActionState(
    async (prev: BillingActionResult, formData: FormData) => {
      setErrorDismissed(false);
      return respondToProposalAction(prev, formData);
    },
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

  const showError = Boolean(state.message) && !errorDismissed && !pending;

  return (
    <form
      action={action}
      onSubmit={() => setErrorDismissed(true)}
      className="space-y-4"
    >
      <input type="hidden" name="public_token" value={publicToken} />
      <input type="hidden" name="decision" value={decision} />

      {showError && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {state.message}
        </div>
      )}

      <div
        role="group"
        aria-label="Proposal decision"
        className="flex flex-wrap gap-2"
      >
        <button
          type="button"
          disabled={pending}
          aria-pressed={decision === "ACCEPTED"}
          onClick={() => {
            setDecision("ACCEPTED");
            setErrorDismissed(true);
          }}
          className={`inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-4 py-2 text-sm font-medium transition-colors disabled:opacity-50 ${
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
          disabled={pending}
          aria-pressed={decision === "DECLINED"}
          onClick={() => {
            setDecision("DECLINED");
            setErrorDismissed(true);
          }}
          className={`inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-4 py-2 text-sm font-medium transition-colors disabled:opacity-50 ${
            decision === "DECLINED"
              ? "border-destructive bg-destructive text-destructive-foreground"
              : "border-border bg-background text-muted-foreground hover:text-foreground"
          }`}
        >
          <IconX size={16} aria-hidden="true" />
          <span>Decline Proposal</span>
        </button>
      </div>

      {decision === "ACCEPTED" && (
        <Input
          name="signer_name"
          label="Full name (electronic signature)"
          value={signerName}
          disabled={pending}
          onChange={(e) => {
            setSignerName(e.currentTarget.value);
            setErrorDismissed(true);
          }}
          required
        />
      )}

      <Textarea
        name="feedback"
        label={
          decision === "ACCEPTED"
            ? "Notes or kickoff preferences (optional)"
            : "Reason for declining or feedback (optional)"
        }
        value={feedback}
        disabled={pending}
        onChange={(e) => {
          setFeedback(e.currentTarget.value);
          setErrorDismissed(true);
        }}
        rows={3}
      />

      <Button type="submit" variant="primary" disabled={pending}>
        {pending
          ? "Submitting…"
          : decision === "ACCEPTED"
            ? "Sign & Accept Proposal"
            : "Decline Proposal"}
      </Button>
    </form>
  );
}
