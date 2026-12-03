import Link from "next/link";
import { Card } from "@lerhem/ui";

export default function DashboardNotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/40 px-4 py-12">
      <Card className="w-full max-w-md space-y-5 p-8">
        <p className="font-mono text-xs font-semibold tracking-wider text-secondary uppercase">
          404 — Not Found
        </p>
        <h1 className="font-heading text-2xl font-bold text-foreground">
          Workspace page not found
        </h1>
        <p className="text-sm text-muted-foreground">
          This route does not exist or you do not have access to view it.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/"
            className="inline-flex min-h-10 items-center rounded-xl bg-foreground px-4 py-2 text-sm font-semibold text-background hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Open workspace
          </Link>
          <Link
            href="/login"
            className="inline-flex min-h-10 items-center rounded-xl border border-border bg-background px-4 py-2 text-sm font-medium text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Sign in
          </Link>
        </div>
      </Card>
    </main>
  );
}
