import type { ComponentType, ReactNode } from "react";
import { cn } from "./utils";

export interface BreadcrumbItem {
  label: string;
  href: string;
}

export interface BreadcrumbLinkProps {
  href: string;
  className?: string;
  "aria-current"?: "page";
  children: ReactNode;
}

export interface BreadcrumbsProps {
  items: BreadcrumbItem[];
  ariaLabel?: string;
  className?: string;
  LinkComponent?: ComponentType<BreadcrumbLinkProps>;
}

function DefaultAnchor({
  href,
  className,
  children,
  ...rest
}: BreadcrumbLinkProps) {
  return (
    <a href={href} className={className} {...rest}>
      {children}
    </a>
  );
}

export function Breadcrumbs({
  items,
  ariaLabel = "Breadcrumbs",
  className,
  LinkComponent = DefaultAnchor,
}: BreadcrumbsProps) {
  if (items.length === 0) return null;

  return (
    <nav aria-label={ariaLabel} className={cn("breadcrumb text-sm", className)}>
      <ol>
        {items.map((item, index) => {
          const isCurrent = index === items.length - 1;
          return (
            <li key={`${item.href}-${index}`}>
              <LinkComponent
                href={item.href}
                aria-current={isCurrent ? "page" : undefined}
                className={cn(
                  "rounded-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  isCurrent
                    ? "font-semibold text-foreground"
                    : "text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:underline",
                )}
              >
                {item.label}
              </LinkComponent>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
