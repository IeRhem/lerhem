import { cn } from "./utils";

export interface BrandMarkProps {
  size?: number;
  className?: string;
  decorative?: boolean;
}

export function BrandMark({
  size = 32,
  className,
  decorative = true,
}: BrandMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      aria-hidden={decorative ? "true" : undefined}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : "leRhem logo"}
    >
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="15"
        fill="var(--foreground)"
      />
      <rect
        x="2.75"
        y="2.75"
        width="58.5"
        height="58.5"
        rx="14.25"
        stroke="var(--secondary)"
        strokeOpacity="0.45"
        strokeWidth="1.5"
      />
      <path
        d="M13 17.5C13 16.67 13.67 16 14.5 16H17.5C18.33 16 19 16.67 19 17.5V41.5C19 42.88 20.12 44 21.5 44H24.5C25.33 44 26 44.67 26 45.5V47.5C26 48.33 25.33 49 24.5 49H20C16.13 49 13 45.87 13 42V17.5Z"
        fill="var(--background)"
      />
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M29 17.5C29 16.67 29.67 16 30.5 16H41C46.8 16 51 19.9 51 25.5C51 31.1 46.8 35 41 35H35V47.5C35 48.33 34.33 49 33.5 49H30.5C29.67 49 29 48.33 29 47.5V17.5ZM35 21.4V29.6H40.6C43.3 29.6 45 27.9 45 25.5C45 23.1 43.3 21.4 40.6 21.4H35Z"
        fill="var(--background)"
      />
      <path
        d="M37.5 34.5H44.4L51.2 49H43.9L37.5 34.5Z"
        fill="var(--primary)"
      />
      <rect
        x="46"
        y="11.5"
        width="5.5"
        height="5.5"
        rx="1.3"
        fill="var(--primary)"
      />
    </svg>
  );
}

export interface BrandLogoProps {
  size?: "sm" | "md" | "lg";
  suffix?: string;
  className?: string;
}

const sizeMap = {
  sm: { mark: 28, text: "text-lg" },
  md: { mark: 34, text: "text-xl" },
  lg: { mark: 42, text: "text-2xl" },
} as const;

export function BrandLogo({ size = "sm", suffix, className }: BrandLogoProps) {
  const dims = sizeMap[size];

  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <BrandMark size={dims.mark} decorative />
      <span
        className={cn(
          "font-heading font-bold tracking-tight text-foreground",
          dims.text,
        )}
      >
        leRhem
        {suffix ? (
          <span className="ml-1.5 font-sans text-xs font-semibold tracking-wider text-secondary uppercase">
            {suffix}
          </span>
        ) : null}
      </span>
    </span>
  );
}
