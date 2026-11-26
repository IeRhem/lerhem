export function OverviewSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading overview"
      className="space-y-10"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <div className="h-9 w-72 max-w-full animate-pulse rounded-lg bg-muted" />
          <div className="h-4 w-56 max-w-full animate-pulse rounded-md bg-muted" />
        </div>
        <div className="h-7 w-32 animate-pulse rounded-lg bg-muted" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-28 animate-pulse rounded-2xl border border-border bg-card p-6"
          />
        ))}
      </div>

      <div className="grid grid-cols-1 gap-8 xl:grid-cols-2">
        {Array.from({ length: 2 }).map((_, col) => (
          <div key={col} className="space-y-3">
            <div className="h-6 w-44 animate-pulse rounded-md bg-muted" />
            {Array.from({ length: 3 }).map((__, row) => (
              <div
                key={row}
                className="h-24 animate-pulse rounded-2xl border border-border bg-card"
              />
            ))}
          </div>
        ))}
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
  columns = 1,
}: {
  label: string;
  columns?: 1 | 2;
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

      <div
        className={
          columns === 2
            ? "grid max-w-4xl grid-cols-1 gap-8 lg:grid-cols-2"
            : "max-w-2xl"
        }
      >
        {Array.from({ length: columns }).map((_, index) => (
          <div
            key={index}
            className="h-80 animate-pulse rounded-2xl border border-border bg-card"
          />
        ))}
      </div>
    </div>
  );
}
