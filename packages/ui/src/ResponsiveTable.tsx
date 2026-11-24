import { useId, type ReactNode } from "react";
import { cn } from "./utils";

export interface ResponsiveTableProps {
  caption: string;
  hideCaption?: boolean;
  headers: string[];
  className?: string;
  children: ReactNode;
}

export function ResponsiveTable({
  caption,
  hideCaption = true,
  headers,
  className,
  children,
}: ResponsiveTableProps) {
  const captionId = useId();

  return (
    <div
      tabIndex={0}
      role="region"
      aria-labelledby={captionId}
      className={cn(
        "table-wrapper rounded-2xl border border-border bg-card",
        className,
      )}
    >
      <table>
        <caption
          id={captionId}
          className={hideCaption ? "visually-hidden" : "p-4 text-left text-sm font-medium text-muted-foreground"}
        >
          {caption}
        </caption>
        <thead>
          <tr>
            {headers.map((header) => (
              <th
                key={header}
                scope="col"
                className="border-b border-border px-4 py-3 text-left text-xs font-semibold tracking-wider text-muted-foreground uppercase"
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border text-sm">{children}</tbody>
      </table>
    </div>
  );
}
