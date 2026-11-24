"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Button, Card, Input, Textarea } from "@lerhem/ui";
import {
  submitContactInquiry,
  type ContactActionState,
} from "./actions";

const initialState: ContactActionState = {
  status: "idle",
  message: "",
};

const budgetOptions = [
  "Under $3k",
  "$3k – $10k",
  "$10k – $25k",
  "$25k+ / Retainer",
] as const;

export default function ContactForm() {
  const [state, formAction, pending] = useActionState(
    submitContactInquiry,
    initialState,
  );
  const [clientErrors, setClientErrors] = useState<
    Partial<Record<"name" | "email" | "project_summary", string>>
  >({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const summaryAlertRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (state.status === "error") {
      summaryAlertRef.current?.focus();
    }
  }, [state]);

  const validateField = (field: string, value: string): string | undefined => {
    const trimmed = value.trim();
    if (field === "name" && trimmed.length < 2) {
      return "Please enter your full name (at least 2 characters).";
    }
    if (
      field === "email" &&
      (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed))
    ) {
      return "Please enter a valid email address.";
    }
    if (field === "project_summary" && trimmed.length < 15) {
      return "Please include at least 15 characters describing your project.";
    }
    return undefined;
  };

  if (state.status === "success") {
    return (
      <Card
        role="status"
        aria-live="polite"
        className="border-primary/40 bg-secondary/5 p-8"
      >
        <h2 className="font-heading text-3xl font-bold text-foreground">
          Message received
        </h2>
        <p className="mt-3 text-lg text-muted-foreground">{state.message}</p>
      </Card>
    );
  }

  const mergedErrors = {
    ...state.fieldErrors,
    ...clientErrors,
  };

  return (
    <Card className="p-6 sm:p-8">
      <form action={formAction} method="POST" noValidate className="space-y-6">
        {state.status === "error" && state.message && (
          <div
            ref={summaryAlertRef}
            tabIndex={-1}
            role="status"
            aria-live="polite"
            className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm font-medium text-destructive"
          >
            {state.message}
          </div>
        )}

        {/* Accessible anti-spam honeypot hidden from sighted and assistive users */}
        <div className="visually-hidden" aria-hidden="true">
          <label htmlFor="website_honeypot">Leave this field blank</label>
          <input
            type="text"
            id="website_honeypot"
            name="website_honeypot"
            tabIndex={-1}
            autoComplete="off"
          />
        </div>

        <Input
          name="name"
          label="Full name"
          autoComplete="name"
          enterKeyHint="next"
          required
          minLength={2}
          maxLength={160}
          error={mergedErrors.name}
          onBlur={(e) => {
            if (!e.currentTarget.value && !touched.name) return;
            setTouched((prev) => ({ ...prev, name: true }));
            setClientErrors((prev) => ({
              ...prev,
              name: validateField("name", e.currentTarget.value),
            }));
          }}
          onChange={(e) => {
            if (mergedErrors.name && !validateField("name", e.currentTarget.value)) {
              setClientErrors((prev) => ({ ...prev, name: undefined }));
            }
          }}
        />

        <Input
          type="email"
          name="email"
          label="Email address"
          autoComplete="email"
          identifierField
          enterKeyHint="next"
          required
          error={mergedErrors.email}
          onBlur={(e) => {
            if (!e.currentTarget.value && !touched.email) return;
            setTouched((prev) => ({ ...prev, email: true }));
            setClientErrors((prev) => ({
              ...prev,
              email: validateField("email", e.currentTarget.value),
            }));
          }}
          onChange={(e) => {
            if (
              mergedErrors.email &&
              !validateField("email", e.currentTarget.value)
            ) {
              setClientErrors((prev) => ({ ...prev, email: undefined }));
            }
          }}
        />

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <Input
            name="company"
            label="Company or team (optional)"
            autoComplete="organization"
            enterKeyHint="next"
            maxLength={160}
          />
          <Input
            name="timeline"
            label="Target timeline (optional)"
            hint="e.g. 6 weeks, Q2 launch, ASAP"
            enterKeyHint="next"
            maxLength={80}
          />
        </div>

        <fieldset className="space-y-2.5">
          <legend className="text-sm font-medium text-foreground">
            Estimated budget range
          </legend>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {budgetOptions.map((option) => {
              const optionId = `budget-${option.replace(/[^a-zA-Z0-9]/g, "-").toLowerCase()}`;
              return (
                <div
                  key={option}
                  className="flex min-h-12 items-center gap-3 rounded-xl border border-border bg-background px-4 py-2.5"
                >
                  <input
                    type="radio"
                    id={optionId}
                    name="budget_range"
                    value={option}
                    className="size-4 accent-secondary"
                  />
                  <label
                    htmlFor={optionId}
                    className="cursor-pointer py-1 text-sm font-medium text-foreground"
                  >
                    {option}
                  </label>
                </div>
              );
            })}
          </div>
        </fieldset>

        <Textarea
          name="project_summary"
          label="What are we building?"
          hint="Share the core workflow, any existing stack, and what success looks like."
          required
          minLength={15}
          rows={6}
          error={mergedErrors.project_summary}
          onBlur={(e) => {
            if (!e.currentTarget.value && !touched.project_summary) return;
            setTouched((prev) => ({ ...prev, project_summary: true }));
            setClientErrors((prev) => ({
              ...prev,
              project_summary: validateField(
                "project_summary",
                e.currentTarget.value,
              ),
            }));
          }}
          onChange={(e) => {
            if (
              mergedErrors.project_summary &&
              !validateField("project_summary", e.currentTarget.value)
            ) {
              setClientErrors((prev) => ({
                ...prev,
                project_summary: undefined,
              }));
            }
          }}
        />

        <Button
          type="submit"
          variant="primary"
          size="lg"
          disabled={pending}
          className="w-full sm:w-auto"
        >
          {pending ? "Sending inquiry…" : "Send project inquiry"}
        </Button>
      </form>
    </Card>
  );
}
