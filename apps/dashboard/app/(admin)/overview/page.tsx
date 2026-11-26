import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { createApiClient } from "@lerhem/api-client";
import { Badge, Card } from "@lerhem/ui";
import { markNotificationReadAction } from "@/app/actions/admin";
import { OverviewSkeleton } from "@/components/AdminSkeletons";
import SubmitButton from "@/components/SubmitButton";
import { formatStatusLabel } from "@/lib/formatters";
import { requireAdminSession } from "@/lib/session";

export const metadata: Metadata = {
  title: "Overview | leRhem Portal",
};

async function OverviewData() {
  const { user, accessToken } = await requireAdminSession();
  const api = createApiClient({ accessToken });
  const [overview, notifications, inquiries] = await Promise.all([
    api.getAdminOverview(),
    api.listNotifications(),
    api.listInquiries(),
  ]);

  const metrics = [
    {
      label: "Active Projects",
      value: overview.active_projects,
      href: "/projects",
    },
    {
      label: "New Inquiries",
      value: overview.new_inquiries,
      href: "/inquiries",
    },
    { label: "Clients", value: overview.total_clients, href: "/projects" },
    {
      label: "Published Work",
      value:
        overview.published_case_studies + overview.published_journal_entries,
      href: "/content",
    },
  ];

  const unreadLabel =
    overview.unread_notifications === 1
      ? "1 unread alert"
      : `${overview.unread_notifications} unread alerts`;

  return (
    <div className="space-y-10">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl break-words">
            Welcome back, {user.full_name || user.email}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track active engagements, incoming leads, and system alerts.
          </p>
        </div>
        <Badge
          variant={overview.unread_notifications > 0 ? "primary" : "muted"}
          className="w-fit shrink-0 tabular-nums"
        >
          {unreadLabel}
        </Badge>
      </header>

      <section
        aria-label="Key metrics"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {metrics.map((metric) => (
          <Link
            key={metric.label}
            href={metric.href}
            className="group block min-w-0 rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <Card className="h-full transition-colors group-hover:border-secondary">
              <p className="text-sm text-muted-foreground">{metric.label}</p>
              <p className="mt-2 font-heading text-4xl font-bold text-foreground tabular-nums">
                {metric.value}
              </p>
            </Card>
          </Link>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-8 xl:grid-cols-2">
        <section
          aria-labelledby="recent-leads-heading"
          className="min-w-0 space-y-4"
        >
          <div className="flex items-center justify-between gap-3">
            <h2
              id="recent-leads-heading"
              className="font-heading text-xl font-bold text-foreground"
            >
              Recent Inquiries
            </h2>
            <Link
              href="/inquiries"
              className="shrink-0 rounded-md text-sm font-medium text-secondary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              View all &rarr;
            </Link>
          </div>
          {inquiries.length === 0 ? (
            <Card className="space-y-2 text-sm text-muted-foreground">
              <p className="font-medium text-foreground">No inquiries yet</p>
              <p>
                New leads submitted on lerhem.dev/contact will appear here
                automatically.
              </p>
            </Card>
          ) : (
            <div className="space-y-3">
              {inquiries.slice(0, 5).map((lead) => (
                <Card key={lead.id} className="min-w-0 space-y-2 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <p className="min-w-0 font-medium text-foreground break-words">
                      {lead.name}
                    </p>
                    <Badge
                      variant={lead.status === "NEW" ? "primary" : "muted"}
                      className="shrink-0"
                    >
                      {formatStatusLabel(lead.status)}
                    </Badge>
                  </div>
                  <p className="line-clamp-2 text-sm text-muted-foreground break-words">
                    {lead.project_summary}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {lead.email}
                    {lead.budget_range ? ` • ${lead.budget_range}` : ""}
                  </p>
                </Card>
              ))}
            </div>
          )}
        </section>

        <section
          aria-labelledby="notifications-heading"
          className="min-w-0 space-y-4"
        >
          <h2
            id="notifications-heading"
            className="font-heading text-xl font-bold text-foreground"
          >
            Notification Inbox
          </h2>
          {notifications.length === 0 ? (
            <Card className="space-y-2 text-sm text-muted-foreground">
              <p className="font-medium text-foreground">All caught up</p>
              <p>
                Repo Watchdog alerts, client task comments, and new leads appear
                here.
              </p>
            </Card>
          ) : (
            <div className="space-y-3">
              {notifications.slice(0, 6).map((item) => (
                <Card
                  key={item.id}
                  className={`min-w-0 space-y-2 p-5 ${
                    item.is_read ? "opacity-75" : "border-secondary/40"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant={
                            item.severity === "CRITICAL"
                              ? "destructive"
                              : "default"
                          }
                        >
                          {formatStatusLabel(item.category)}
                        </Badge>
                        {item.channels_delivered.length > 0 && (
                          <span className="text-xs text-muted-foreground">
                            via {item.channels_delivered.join(", ")}
                          </span>
                        )}
                      </div>
                      <h3 className="mt-2 font-medium text-foreground break-words">
                        {item.title}
                      </h3>
                      <p className="mt-1 text-sm text-muted-foreground break-words">
                        {item.body}
                      </p>
                    </div>
                    {!item.is_read && (
                      <form action={markNotificationReadAction}>
                        <input
                          type="hidden"
                          name="notification_id"
                          value={item.id}
                        />
                        <SubmitButton
                          variant="ghost"
                          size="sm"
                          pendingLabel="Marking…"
                          aria-label={`Mark "${item.title}" as read`}
                        >
                          Mark read
                        </SubmitButton>
                      </form>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export default function AdminOverviewPage() {
  return (
    <Suspense fallback={<OverviewSkeleton />}>
      <OverviewData />
    </Suspense>
  );
}
