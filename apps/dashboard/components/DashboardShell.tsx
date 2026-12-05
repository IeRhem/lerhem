import { Suspense, type ReactNode } from "react";
import { createApiClient } from "@lerhem/api-client";
import DashboardSidebar from "@/components/DashboardSidebar";
import { getActiveSession } from "@/lib/session";

function computeInitials(nameOrEmail: string): string {
  const parts = nameOrEmail.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return nameOrEmail.slice(0, 2).toUpperCase() || "LR";
}

async function AuthenticatedSidebar() {
  const session = await getActiveSession();
  if (!session) {
    return <DashboardSidebar />;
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
    <DashboardSidebar
      userName={displayName}
      userEmail={session.user.email}
      userInitials={computeInitials(displayName)}
      unreadCount={unreadCount}
    />
  );
}

export default function DashboardShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-muted/50 text-foreground lg:flex">
      <a href="#main-content" className="skip-link visually-hidden">
        Skip to main content
      </a>

      <Suspense
        fallback={
          <>
            <div
              aria-hidden="true"
              className="sticky top-0 z-40 h-16 border-b border-border/70 bg-background/90 lg:hidden"
            />
            <div
              aria-hidden="true"
              className="hidden h-dvh w-64 shrink-0 border-e border-border bg-card lg:block"
            />
          </>
        }
      >
        <AuthenticatedSidebar />
      </Suspense>

      <div className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8 lg:px-10 lg:py-10">
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-[84rem] min-w-0 outline-none"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
