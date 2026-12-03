"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function WebErrorBoundary({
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
    <main className="mx-auto flex min-h-[75vh] w-full max-w-3xl flex-col items-start justify-center gap-6 px-6 py-24 text-foreground sm:px-10">
      <p className="font-mono text-xs font-semibold tracking-wider text-secondary uppercase">
        Temporary Issue
      </p>
      <h1 className="font-heading text-4xl font-bold tracking-tight sm:text-5xl">
        Something went wrong loading this page
      </h1>
      <p className="max-w-prose text-base text-muted-foreground">
        The content service may still be waking up. Try refreshing the view or
        return to the homepage.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="rounded-xl bg-foreground px-5 py-2.5 text-sm font-semibold text-background hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Try again
        </button>
        <Link
          href="/"
          className="rounded-xl border border-border bg-card px-5 py-2.5 text-sm font-semibold text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Back home
        </Link>
      </div>
    </main>
  );
}
