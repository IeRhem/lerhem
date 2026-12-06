import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { IconBell, IconLogout } from "@tabler/icons-react";
import { createApiClient } from "@lerhem/api-client";
import { logoutAction } from "@/app/actions/auth";
import DashboardSidebar from "@/components/DashboardSidebar";
import { getActiveSession } from "@/lib/session";

function computeInitials(nameOrEmail: string): string {
  const parts = nameOrEmail.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return nameOrEmail.slice(0, 2).toUpperCase() || "LR";
}

async function NotificationsBellButton() {
  const session = await getActiveSession();
  let unreadCount = 0;

  if (session) {
    try {
      const notifications = await createApiClient({
        accessToken: session.accessToken,
      }).listNotifications();
      unreadCount = notifications.filter((item) => !item.is_read).length;
    } catch {
      unreadCount = 0;
    }
  }

  return (
    <Link
      href="/overview#notifications-heading"
      aria-label={
        unreadCount > 0
          ? `Notifications (${unreadCount} unread)`
          : "Notifications"
      }
      className="relative flex size-8 items-center justify-center rounded-lg border border-border/70 bg-card text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <IconBell size={16} stroke={1.75} aria-hidden="true" />
      {unreadCount > 0 && (
        <span
          aria-hidden="true"
          className="absolute top-1.5 end-1.5 size-2 rounded-xs bg-primary ring-2 ring-card"
        />
      )}
    </Link>
  );
}

async function SidebarUserFooter() {
  const session = await getActiveSession();
  const displayName =
    session?.user.full_name || session?.user.email || "leRhem Admin";
  const userEmail = session?.user.email;
  const userInitials = computeInitials(displayName);

  return (
    <div className="flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-card p-1.5 shadow-2xs">
      <Link
        href="/account"
        aria-label={`Account settings for ${displayName}`}
        className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg p-1 transition-colors hover:bg-muted/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-primary/35 text-xs font-bold text-foreground">
          {userInitials}
        </span>
        <div className="min-w-0">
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
          className="flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <IconLogout size={15} stroke={1.75} aria-hidden="true" />
        </button>
      </form>
    </div>
  );
}

export default function DashboardShell({ children }: { children: ReactNode }) {
  return (
    <DashboardSidebar
      notificationsSlot={
        <Suspense
          fallback={
            <span
              aria-hidden="true"
              className="size-8 rounded-lg border border-border/70 bg-muted/50"
            />
          }
        >
          <NotificationsBellButton />
        </Suspense>
      }
      userFooterSlot={
        <Suspense
          fallback={
            <div
              aria-hidden="true"
              className="h-12 animate-pulse rounded-xl border border-border/70 bg-card/70"
            />
          }
        >
          <SidebarUserFooter />
        </Suspense>
      }
    >
      {children}
    </DashboardSidebar>
  );
}
