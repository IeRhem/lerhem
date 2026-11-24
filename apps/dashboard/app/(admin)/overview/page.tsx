import Link from "next/link";
import { Suspense } from "react";
import { createApiClient } from "@lerhem/api-client";
import { Badge, Button, Card } from "@lerhem/ui";
import { markNotificationReadAction } from "@/app/actions/admin";
import { requireAdminSession } from "@/lib/session";

async function OverviewData() {
  const { user, accessToken } = await requireAdminSession();
  const api = createApiClient({ accessToken });
  const [overview, notifications, inquiries] = await Promise.all([
    api.getAdminOverview(),
    api.listNotifications(),
    api.listInquiries(),
  ]);

  const metrics = [
    { label: "Active Projects", value: overview.active_projects, href: "/projects" },
    { label: "New Inquiries", value: overview.new_inquiries, href: "/inquiries" },
    { label: "Clients", value: overview.total_clients, href: "/projects" },
    {
      label: "Published Work",
      value: overview.published_case_studies + overview.published_journal_entries,
      href: "/content",
    },
  ];

  return (
    <div className="space-y-10">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-wider text-secondary uppercase">
            Command Center
          </p>
          <h1 className="mt-1 font-heading text-3xl font-bold text-foreground sm:text-4xl">
            Welcome back, {user.full_name || user.email}
          </h1>
        </div>
        <Badge variant="primary">
          {overview.unread_notifications} unread alerts
        </Badge>
      </header>

      <section
        aria-label="Key metrics"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {metrics.map((metric) => (
          <Link key={metric.label} href={metric.href}>
            <Card className="transition-colors hover:border-secondary">
              <p className="text-sm text-muted-foreground">{metric.label}</p>
              <p className="mt-2 font-heading text-4xl font-bold text-foreground">
                {metric.value}
              </p>
            </Card>
          </Link>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-8 xl:grid-cols-2">
        <section aria-labelledby="recent-leads-heading" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2
              id="recent-leads-heading"
              className="font-heading text-xl font-bold"
            >
              Recent Inquiries
            </h2>
            <Link
              href="/inquiries"
              className="text-sm font-medium text-secondary hover:underline"
            >
              View all &rarr;
            </Link>
          </div>
          {inquiries.length === 0 ? (
            <Card className="text-sm text-muted-foreground">
              No inquiries submitted yet from the public `/contact` page.
            </Card>
          ) : (
            <div className="space-y-3">
              {inquiries.slice(0, 5).map((lead) => (
                <Card key={lead.id} className="space-y-2 p-5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-medium text-foreground">{lead.name}</p>
                    <Badge
                      variant={lead.status === "NEW" ? "primary" : "muted"}
                    >
                      {lead.status}
                    </Badge>
                  </div>
                  <p className="line-clamp-2 text-sm text-muted-foreground">
                    {lead.project_summary}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {lead.email}
                    {lead.budget_range ? ` • ${lead.budget_range}` : ""}
                  </p>
                </Card>
              ))}
            </div>
          )}
        </section>

        <section aria-labelledby="notifications-heading" className="space-y-4">
          <h2
            id="notifications-heading"
            className="font-heading text-xl font-bold"
          >
            Notification Dispatcher Inbox
          </h2>
          {notifications.length === 0 ? (
            <Card className="text-sm text-muted-foreground">
              No notifications yet. Repo Watchdog, client task comments, and new
              leads appear here.
            </Card>
          ) : (
            <div className="space-y-3">
              {notifications.slice(0, 6).map((item) => (
                <Card
                  key={item.id}
                  className={`space-y-2 p-5 ${
                    item.is_read ? "opacity-70" : "border-secondary/40"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={
                            item.severity === "CRITICAL"
                              ? "destructive"
                              : "default"
                          }
                        >
                          {item.category}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          via {item.channels_delivered.join(", ")}
                        </span>
                      </div>
                      <h3 className="mt-2 font-medium text-foreground">
                        {item.title}
                      </h3>
                      <p className="mt-1 text-sm text-muted-foreground">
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
                        <Button type="submit" variant="ghost" size="sm">
                          Mark read
                        </Button>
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
    <Suspense
      fallback={
        <p className="text-sm text-muted-foreground">Loading overview…</p>
      }
    >
      <OverviewData />
    </Suspense>
  );
}
