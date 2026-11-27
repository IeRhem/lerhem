export function OverviewSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading overview"
      className="space-y-8"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <div className="h-9 w-72 max-w-full animate-pulse rounded-lg bg-muted" />
          <div className="h-4 w-64 max-w-full animate-pulse rounded-md bg-muted" />
        </div>
        <div className="flex gap-2.5">
          <div className="h-10 w-32 animate-pulse rounded-xl bg-muted" />
          <div className="h-10 w-36 animate-pulse rounded-xl bg-muted" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <div className="space-y-6 lg:col-span-7">
          <div className="h-44 animate-pulse rounded-2xl border border-border bg-card" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <div
                key={index}
                className="h-32 animate-pulse rounded-2xl border border-border bg-card"
              />
            ))}
          </div>
          <div className="h-64 animate-pulse rounded-2xl border border-border bg-card" />
        </div>

        <div className="space-y-6 lg:col-span-5">
          <div className="h-72 animate-pulse rounded-2xl border border-border bg-card" />
          <div className="h-64 animate-pulse rounded-2xl border border-border bg-card" />
        </div>
      </div>
    </div>
  );
}

export function TablePageSkeleton({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={label}
      className="space-y-8"
    >
      <div className="space-y-2">
        <div className="h-9 w-64 max-w-full animate-pulse rounded-lg bg-muted" />
        <div className="h-4 w-80 max-w-full animate-pulse rounded-md bg-muted" />
      </div>

      <div className="space-y-3 rounded-2xl border border-border bg-card p-6">
        <div className="h-10 w-full animate-pulse rounded-lg bg-muted" />
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-14 w-full animate-pulse rounded-lg bg-muted/60"
          />
        ))}
      </div>
    </div>
  );
}

export function ProjectsSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading projects"
      className="space-y-8"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="h-9 w-72 max-w-full animate-pulse rounded-lg bg-muted" />
          <div className="h-4 w-64 max-w-full animate-pulse rounded-md bg-muted" />
        </div>
        <div className="flex gap-2">
          <div className="h-11 w-32 animate-pulse rounded-xl bg-muted" />
          <div className="h-11 w-32 animate-pulse rounded-xl bg-muted" />
        </div>
      </div>

      {Array.from({ length: 2 }).map((_, index) => (
        <div
          key={index}
          className="h-72 animate-pulse rounded-2xl border border-border bg-card"
        />
      ))}
    </div>
  );
}

export function FormPageSkeleton({
  label,
  layout = "two-col",
}: {
  label: string;
  layout?: "split" | "two-col";
}) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={label}
      className="space-y-8"
    >
      <div className="space-y-2">
        <div className="h-9 w-64 max-w-full animate-pulse rounded-lg bg-muted" />
        <div className="h-4 w-80 max-w-full animate-pulse rounded-md bg-muted" />
      </div>

      {layout === "split" ? (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          <div className="h-96 animate-pulse rounded-2xl border border-border bg-card lg:col-span-7" />
          <div className="h-72 animate-pulse rounded-2xl border border-border bg-card lg:col-span-5" />
        </div>
      ) : (
        <div className="max-w-4xl space-y-6">
          <div className="h-20 animate-pulse rounded-2xl border border-border bg-card" />
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {Array.from({ length: 2 }).map((_, index) => (
              <div
                key={index}
                className="h-80 animate-pulse rounded-2xl border border-border bg-card"
              />
            ))}
          </div>
          <div className="h-64 animate-pulse rounded-2xl border border-border bg-card" />
        </div>
      )}
    </div>
  );
}
