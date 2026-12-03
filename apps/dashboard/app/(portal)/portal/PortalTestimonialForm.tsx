"use client";

import { useActionState, useState } from "react";
import { IconCheck, IconChevronDown, IconMessageStar } from "@tabler/icons-react";
import { Button, Input, Textarea } from "@lerhem/ui";
import {
  submitPortalTestimonialAction,
  type CommentActionState,
} from "@/app/actions/portal";

const initialState: CommentActionState = {};

export default function PortalTestimonialForm({
  projectSlug,
  projectName,
}: {
  projectSlug: string;
  projectName: string;
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(
    submitPortalTestimonialAction,
    initialState,
  );

  return (
    <div className="border-t border-border bg-muted/15 px-6 py-4 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <IconMessageStar size={16} stroke={1.75} aria-hidden="true" />
          <span>Project completed — care to share a quick testimonial?</span>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-expanded={open}
          onClick={() => setOpen((prev) => !prev)}
        >
          <span>{open ? "Hide form" : "Leave a Testimonial"}</span>
          <IconChevronDown
            size={14}
            stroke={1.75}
            aria-hidden="true"
            className={`transition-transform ${open ? "rotate-180" : ""}`}
          />
        </Button>
      </div>

      {open && (
        <div className="mt-4 rounded-xl border border-border bg-card p-4">
          {state.ok ? (
            <p
              role="status"
              aria-live="polite"
              className="flex items-center gap-2 text-sm font-medium text-foreground"
            >
              <IconCheck
                size={16}
                stroke={2}
                className="text-secondary"
                aria-hidden="true"
              />
              <span>
                Thank you! Your testimonial for {projectName} has been sent for
                review.
              </span>
            </p>
          ) : (
            <form action={formAction} className="space-y-3">
              <input type="hidden" name="project_slug" value={projectSlug} />
              {state.error && (
                <p
                  role="alert"
                  className="rounded-lg border border-destructive/30 bg-destructive/10 p-2.5 text-xs font-medium text-destructive"
                >
                  {state.error}
                </p>
              )}
              <Input
                name="author_role"
                label="Your role / title (optional)"
                placeholder="e.g. Founder, Engineering Lead"
              />
              <Textarea
                name="quote"
                label={`How was working together on ${projectName}?`}
                required
                minLength={10}
                rows={3}
                placeholder="Share a short note on architecture, delivery speed, or collaboration…"
              />
              <div className="flex justify-end">
                <Button type="submit" variant="primary" size="sm" disabled={pending}>
                  {pending ? "Submitting…" : "Submit Testimonial"}
                </Button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
