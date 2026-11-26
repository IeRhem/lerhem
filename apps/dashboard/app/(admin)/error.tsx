"use client";

import {
  IconAlertTriangle,
  IconArrowRight,
  IconRefresh,
} from "@tabler/icons-react";
import Link from "next/link";
import { Button, Card } from "@lerhem/ui";

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <Card
      role="alert"
      className="mx-auto max-w-xl space-y-5 border-destructive/30 p-6 sm:p-8"
    >
      <div className="flex items-start gap-3.5">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-destructive/25 bg-destructive/12 text-destructive">
          <IconAlertTriangle size={20} stroke={1.75} aria-hidden="true" />
        </span>
        <div className="min-w-0 space-y-1.5">
          <h1 className="font-heading text-2xl font-bold text-foreground">
            Couldn&apos;t load this section
          </h1>
          <p className="text-sm text-muted-foreground break-words">
            {error.message ||
              "The API request failed or timed out. Check your connection and try again."}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 pt-1">
        <Button variant="primary" onClick={reset}>
          <IconRefresh size={16} stroke={1.75} aria-hidden="true" />
          <span>Try again</span>
        </Button>
        <Link
          href="/overview"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <span>Back to Overview</span>
          <IconArrowRight size={16} stroke={1.75} aria-hidden="true" />
        </Link>
      </div>
    </Card>
  );
}
