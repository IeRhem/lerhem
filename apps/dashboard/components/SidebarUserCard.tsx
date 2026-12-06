"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconLogout } from "@tabler/icons-react";
import { logoutAction } from "@/app/actions/auth";

export interface SidebarUserCardProps {
  displayName: string;
  userEmail?: string;
  userInitials: string;
  onNavigate?: () => void;
}

export default function SidebarUserCard({
  displayName,
  userEmail,
  userInitials,
  onNavigate,
}: SidebarUserCardProps) {
  const pathname = usePathname();
  const isAccountActive =
    pathname === "/account" || pathname.startsWith("/account/");

  return (
    <div
      className={`flex items-center justify-between gap-1.5 rounded-xl border bg-card p-1.5 shadow-2xs transition-colors ${
        isAccountActive
          ? "border-secondary/60 ring-1 ring-secondary/30"
          : "border-border/70"
      }`}
    >
      <Link
        href="/account"
        onClick={onNavigate}
        aria-current={isAccountActive ? "page" : undefined}
        aria-label={`Account settings for ${displayName}`}
        title="Account settings"
        className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-lg p-1.5 transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-primary/35 text-xs font-bold text-foreground">
          {userInitials}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold text-foreground">
            {displayName}
          </p>
          {userEmail && (
            <p className="truncate text-[11px] text-muted-foreground">
              {userEmail}
            </p>
          )}
        </div>
      </Link>

      <form action={logoutAction}>
        <button
          type="submit"
          aria-label="Sign out"
          title="Sign out"
          className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <IconLogout size={15} stroke={1.75} aria-hidden="true" />
        </button>
      </form>
    </div>
  );
}
