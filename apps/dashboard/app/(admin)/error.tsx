"use client";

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
      className="mx-auto max-w-xl space-y-4 border-destructive/30 p-6 sm:p-8"
    >
      <div className="space-y-1.5">
        <h1 className="font-heading text-2xl font-bold text-foreground">
          Couldn&apos;t load this section
        </h1>
        <p className="text-sm text-muted-foreground">
          {error.message ||
            "The API request failed or timed out. Check your connection and try again."}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3 pt-1">
        <Button variant="primary" onClick={reset}>
          Try again
        </Button>
        <Link
          href="/overview"
          className="inline-flex min-h-11 items-center rounded-xl border border-border px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Back to Overview
        </Link>
      </div>
    </Card>
  );
}
