import Link from "next/link";

export default function WebNotFound() {
  return (
    <main className="mx-auto flex min-h-[75vh] w-full max-w-3xl flex-col items-start justify-center gap-6 px-6 py-24 text-foreground sm:px-10">
      <p className="font-mono text-xs font-semibold tracking-wider text-secondary uppercase">
        404 — Not Found
      </p>
      <h1 className="font-heading text-4xl font-bold tracking-tight sm:text-5xl">
        Page not found
      </h1>
      <p className="max-w-prose text-base text-muted-foreground">
        The case study, article, or route you requested isn&apos;t available here.
      </p>
      <nav aria-label="Recovery links" className="flex flex-wrap items-center gap-3">
        <Link
          href="/"
          className="rounded-xl bg-foreground px-5 py-2.5 text-sm font-semibold text-background hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Home
        </Link>
        <Link
          href="/projects"
          className="rounded-xl border border-border bg-card px-5 py-2.5 text-sm font-semibold text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Projects
        </Link>
        <Link
          href="/journal"
          className="rounded-xl border border-border bg-card px-5 py-2.5 text-sm font-semibold text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Journal
        </Link>
        <Link
          href="/contact"
          className="rounded-xl border border-border bg-card px-5 py-2.5 text-sm font-semibold text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Get in touch
        </Link>
      </nav>
    </main>
  );
}
