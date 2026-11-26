import { Suspense, type ReactNode } from "react";
import { createApiClient } from "@lerhem/api-client";
import DashboardNavbar from "@/components/DashboardNavbar";
import { getActiveSession } from "@/lib/session";

function computeInitials(nameOrEmail: string): string {
  const parts = nameOrEmail.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return nameOrEmail.slice(0, 2).toUpperCase() || "LR";
}

async function AuthenticatedNavbar() {
  const session = await getActiveSession();
  if (!session) {
    return <DashboardNavbar />;
  }

  let unreadCount = 0;
  try {
    const notifications = await createApiClient({
      accessToken: session.accessToken,
    }).listNotifications();
    unreadCount = notifications.filter((item) => !item.is_read).length;
  } catch {
    unreadCount = 0;
  }

  const displayName = session.user.full_name || session.user.email;

  return (
    <DashboardNavbar
      userName={displayName}
      userEmail={session.user.email}
      userInitials={computeInitials(displayName)}
      unreadCount={unreadCount}
    />
  );
}

export default function DashboardShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-muted/50 text-foreground">
      <a href="#main-content" className="skip-link visually-hidden">
        Skip to main content
      </a>

      <Suspense
        fallback={
          <div
            aria-hidden="true"
            className="fixed inset-x-0 top-0 z-40 h-[4.5rem] border-b border-border/60 bg-background/85 backdrop-blur-md"
          />
        }
      >
        <AuthenticatedNavbar />
      </Suspense>

      <div className="mx-auto flex w-full max-w-[88rem] flex-col px-4 pt-24 pb-12 sm:px-8 sm:pt-28">
        <main id="main-content" tabIndex={-1} className="min-w-0 flex-1 outline-none">
          {children}
        </main>
      </div>
    </div>
  );
}
