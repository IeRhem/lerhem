import type { ReactNode } from "react";
import {
  IconAlertTriangle,
  IconCircleCheck,
  IconCircleDashed,
  IconClock,
  IconProgress,
  IconSparkles,
} from "@tabler/icons-react";
import { cn } from "@lerhem/ui";
import { formatStatusLabel } from "@/lib/formatters";

export type StatusTone =
  | "neutral"
  | "primary"
  | "secondary"
  | "destructive"
  | "outline";

export interface StatusBadgeProps {
  status?: string;
  tone?: StatusTone;
  icon?: ReactNode;
  children?: ReactNode;
  className?: string;
}

const toneClasses: Record<StatusTone, string> = {
  primary: "border border-primary/40 bg-primary/25 text-primary-foreground",
  secondary: "border border-secondary/25 bg-secondary/12 text-secondary",
  destructive:
    "border border-destructive/25 bg-destructive/12 text-destructive",
  outline: "border border-border bg-background text-foreground",
  neutral: "border border-border/60 bg-muted text-muted-foreground",
};

function resolveStatusDefaults(status: string): {
  tone: StatusTone;
  icon: ReactNode;
} {
  const iconProps = {
    size: 14,
    stroke: 2,
    "aria-hidden": true as const,
  };

  switch (status) {
    case "NEW":
      return { tone: "primary", icon: <IconSparkles {...iconProps} /> };
    case "IN_REVIEW":
    case "PENDING":
      return { tone: "secondary", icon: <IconClock {...iconProps} /> };
    case "PROPOSAL_SENT":
    case "IN_PROGRESS":
      return { tone: "secondary", icon: <IconProgress {...iconProps} /> };
    case "CONVERTED":
    case "COMPLETED":
    case "DONE":
    case "PUBLISHED":
    case "ACTIVE":
      return { tone: "primary", icon: <IconCircleCheck {...iconProps} /> };
    case "CRITICAL":
      return {
        tone: "destructive",
        icon: <IconAlertTriangle {...iconProps} />,
      };
    case "DRAFT":
    case "ARCHIVED":
    case "PAUSED":
      return { tone: "neutral", icon: <IconCircleDashed {...iconProps} /> };
    default:
      return { tone: "neutral", icon: null };
  }
}

export function StatusBadge({
  status,
  tone,
  icon,
  children,
  className,
}: StatusBadgeProps) {
  const resolved = status ? resolveStatusDefaults(status) : null;
  const activeTone = tone ?? resolved?.tone ?? "neutral";
  const activeIcon = icon !== undefined ? icon : resolved?.icon;
  const label = children ?? (status ? formatStatusLabel(status) : null);

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium",
        toneClasses[activeTone],
        className,
      )}
    >
      {activeIcon}
      <span>{label}</span>
    </span>
  );
}
