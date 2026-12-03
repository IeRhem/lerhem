"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Button, Card } from "@lerhem/ui";

export default function DashboardErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/40 px-4 py-12">
      <Card className="w-full max-w-md space-y-5 p-8">
        <p className="font-mono text-xs font-semibold tracking-wider text-secondary uppercase">
          Portal Error
        </p>
        <h1 className="font-heading text-2xl font-bold text-foreground">
          Unable to load this workspace view
        </h1>
        <p className="text-sm text-muted-foreground">
          A temporary API or network error prevented rendering this page. Retry
          below or sign in again if your session expired.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="primary" onClick={() => reset()}>
            Retry
          </Button>
          <Link
            href="/login"
            className="inline-flex min-h-10 items-center rounded-xl border border-border bg-background px-4 py-2 text-sm font-medium text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Back to sign in
          </Link>
        </div>
      </Card>
    </main>
  );
}
