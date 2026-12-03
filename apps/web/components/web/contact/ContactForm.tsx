"use client";

import { IconArrowRight, IconInfoCircle } from "@tabler/icons-react";
import { useActionState, useEffect, useRef, useState } from "react";
import { Button, Input, Textarea } from "@lerhem/ui";
import { captureEvent } from "@/lib/analytics";
import {
  submitContactInquiry,
  type ContactActionState,
} from "@/lib/actions/contact/actions";

const initialState: ContactActionState = {
  status: "idle",
  message: "",
};

const budgetOptions = [
  "Under $1k",
  "$1k – $10k",
  "$10k – $25k",
  "$25k+ / Retainer",
] as const;

const softFieldClass =
  "border-border/60 bg-muted/50 transition-colors focus-visible:bg-background";

export default function ContactForm({
  preferWhatsapp = true,
}: {
  preferWhatsapp?: boolean;
}) {
  const [state, formAction, pending] = useActionState(
    submitContactInquiry,
    initialState,
  );
  const [clientErrors, setClientErrors] = useState<
    Partial<Record<"name" | "email" | "project_summary", string>>
  >({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const summaryAlertRef = useRef<HTMLDivElement>(null);
  const trackedSuccessRef = useRef(false);

  useEffect(() => {
    if (state.status === "error") {
      summaryAlertRef.current?.focus();
    } else if (state.status === "success" && !trackedSuccessRef.current) {
      trackedSuccessRef.current = true;
      captureEvent("inquiry_submitted", { prefer_whatsapp: preferWhatsapp });
    }
  }, [state, preferWhatsapp]);

  const validateField = (field: string, value: string): string | undefined => {
    const trimmed = value.trim();
    if (field === "name" && trimmed.length < 2) {
      return "Please enter your name (at least 2 characters).";
    }
    if (
      field === "email" &&
      (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed))
    ) {
      return "Please enter a valid email address.";
    }
    if (field === "project_summary" && trimmed.length < 15) {
      return "Share a few quick lines (15+ characters) about what you have in mind.";
    }
    return undefined;
  };

  if (state.status === "success") {
    return (
      <div className="rounded-[2rem] border border-border/70 bg-muted/60 p-3 shadow-sm sm:p-4">
        <div
          role="status"
          aria-live="polite"
          className="rounded-3xl border border-border/60 bg-card p-8 shadow-xs sm:p-10"
        >
          <h2 className="font-heading text-3xl font-bold text-foreground">
            Message received
          </h2>
          <p className="mt-3 text-lg text-muted-foreground">{state.message}</p>
        </div>
      </div>
    );
  }

  const mergedErrors = {
    ...state.fieldErrors,
    ...clientErrors,
  };

  return (
    <div className="rounded-[2rem] border border-border/70 bg-muted/60 p-1 shadow-sm sm:p-2">
      <div className="rounded-3xl border border-border/60 bg-card p-6 shadow-xs sm:p-9">
        <h2
          id="contact-form-heading"
          className="font-heading text-2xl font-bold text-foreground"
        >
          Start a Conversation
        </h2>

        <form
          action={formAction}
          method="POST"
          aria-labelledby="contact-form-heading"
          noValidate
          className="mt-6 space-y-5"
        >
          {state.status === "error" && state.message && (
            <div
              ref={summaryAlertRef}
              tabIndex={-1}
              role="status"
              aria-live="polite"
              className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm font-medium text-destructive"
            >
              <p>{state.message}</p>
              {state.details && state.details.length > 0 && (
                <ul className="mt-2 list-disc space-y-1 pl-5 text-xs font-normal">
                  {state.details.map((detail) => (
                    <li key={detail}>{detail}</li>
                  ))}
                </ul>
              )}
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

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Input
              name="name"
              label="Name"
              defaultValue={state.values?.name ?? ""}
              autoComplete="name"
              enterKeyHint="next"
              required
              minLength={2}
              maxLength={160}
              className={softFieldClass}
              error={mergedErrors.name}
              onBlur={(e) => {
                const value = e.currentTarget.value;
                if (!value && !touched.name) return;
                setTouched((prev) => ({ ...prev, name: true }));
                setClientErrors((prev) => ({
                  ...prev,
                  name: validateField("name", value),
                }));
              }}
              onChange={(e) => {
                const value = e.currentTarget.value;
                if (mergedErrors.name && !validateField("name", value)) {
                  setClientErrors((prev) => ({ ...prev, name: undefined }));
                }
              }}
            />

            <Input
              type="email"
              name="email"
              label="Email"
              defaultValue={state.values?.email ?? ""}
              autoComplete="email"
              identifierField
              enterKeyHint="next"
              required
              className={softFieldClass}
              error={mergedErrors.email}
              onBlur={(e) => {
                const value = e.currentTarget.value;
                if (!value && !touched.email) return;
                setTouched((prev) => ({ ...prev, email: true }));
                setClientErrors((prev) => ({
                  ...prev,
                  email: validateField("email", value),
                }));
              }}
              onChange={(e) => {
                const value = e.currentTarget.value;
                if (mergedErrors.email && !validateField("email", value)) {
                  setClientErrors((prev) => ({ ...prev, email: undefined }));
                }
              }}
            />
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Input
              name="company"
              label="Company (optional)"
              defaultValue={state.values?.company ?? ""}
              autoComplete="organization"
              enterKeyHint="next"
              maxLength={160}
              className={softFieldClass}
            />

            <Input
              type="tel"
              name="phone"
              defaultValue={state.values?.phone ?? ""}
              label={
                preferWhatsapp
                  ? "WhatsApp Number (optional)"
                  : "Phone Number (optional)"
              }
              hint={
                preferWhatsapp
                  ? "WhatsApp-enabled number with country code (e.g. +234…)"
                  : undefined
              }
              autoComplete="tel"
              inputMode="tel"
              identifierField
              enterKeyHint="next"
              maxLength={40}
              className={softFieldClass}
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
                    className="flex min-h-12 items-center gap-3 rounded-xl border border-border/60 bg-muted/50 px-4 py-2.5 transition-colors has-checked:border-secondary has-checked:bg-secondary/10"
                  >
                    <input
                      type="radio"
                      id={optionId}
                      name="budget_range"
                      value={option}
                      defaultChecked={state.values?.budget_range === option}
                      className="size-4 accent-secondary"
                    />
                    <label
                      htmlFor={optionId}
                      className="flex-1 cursor-pointer py-1 text-sm font-medium text-foreground"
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
            label="Tell me about what you’re building"
            defaultValue={state.values?.project_summary ?? ""}
            hint="Share your idea, goals, or the problem you want solved — rough notes are welcome."
            required
            minLength={15}
            rows={5}
            className={softFieldClass}
            error={mergedErrors.project_summary}
            onBlur={(e) => {
              const value = e.currentTarget.value;
              if (!value && !touched.project_summary) return;
              setTouched((prev) => ({ ...prev, project_summary: true }));
              setClientErrors((prev) => ({
                ...prev,
                project_summary: validateField("project_summary", value),
              }));
            }}
            onChange={(e) => {
              const value = e.currentTarget.value;
              if (
                mergedErrors.project_summary &&
                !validateField("project_summary", value)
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
            variant="secondary"
            size="lg"
            disabled={pending}
            className="w-full"
          >
            <span>{pending ? "Sending…" : "Let’s Talk"}</span>
            <IconArrowRight size={18} stroke={2} aria-hidden="true" />
          </Button>

          <p className="flex items-start gap-2 pt-1 text-xs leading-relaxed text-muted-foreground">
            <IconInfoCircle
              size={16}
              stroke={1.8}
              className="mt-0.5 shrink-0"
              aria-hidden="true"
            />
            <span>
              I respect your data and keep project details strictly confidential
              — your information is never shared without your consent.
            </span>
          </p>
        </form>
      </div>
    </div>
  );
}
