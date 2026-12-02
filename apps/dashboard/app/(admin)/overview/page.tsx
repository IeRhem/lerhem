import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  IconAlertTriangle,
  IconArrowRight,
  IconArticle,
  IconBell,
  IconBolt,
  IconBrandWhatsapp,
  IconBriefcase,
  IconCheck,
  IconChevronRight,
  IconClock,
  IconExternalLink,
  IconFolders,
  IconInbox,
  IconMailForward,
  IconMarkdown,
  IconPlus,
  IconUserCog,
} from "@tabler/icons-react";
import { createApiClient } from "@lerhem/api-client";
import { OverviewSkeleton } from "@/components/AdminSkeletons";
import { StatusBadge } from "@/components/StatusBadge";
import SubmitButton from "@/components/SubmitButton";
import { formatStatusLabel } from "@/lib/formatters";
import { requireAdminSession } from "@/lib/session";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/app/actions/admin";

export const metadata: Metadata = {
  title: "Overview | leRhem Portal",
};

const quickActions = [
  {
    href: "/projects",
    title: "Clients, Milestones & Tasks",
    description: "Track project delivery and client portal visibility.",
    icon: IconFolders,
  },
  {
    href: "/content",
    title: "Publish Case Study or Article",
    description: "Draft or publish Markdown work to lerhem.dev.",
    icon: IconMarkdown,
  },
  {
    href: "/content?tab=contact",
    title: "Contact & WhatsApp Channels",
    description: "Update public contact email, location, and wa.me link.",
    icon: IconBrandWhatsapp,
  },
  {
    href: "/account",
    title: "Admin Profile & Password",
    description: "Manage sign-in credentials and display name.",
    icon: IconUserCog,
  },
] as const;

async function OverviewData() {
  const { user, accessToken } = await requireAdminSession();
  const api = createApiClient({ accessToken });
  const [overview, notifications, inquiries] = await Promise.all([
    api.getAdminOverview(),
    api.listNotifications(),
    api.listInquiries(),
  ]);

  const newestNewInquiry = inquiries.find((item) => item.status === "NEW");
  const publishedTotal =
    overview.published_case_studies + overview.published_journal_entries;

  const statusParts = [
    `${overview.new_inquiries} new ${overview.new_inquiries === 1 ? "inquiry" : "inquiries"}`,
    `${overview.active_projects} active ${overview.active_projects === 1 ? "project" : "projects"}`,
    `${overview.unread_notifications} unread ${overview.unread_notifications === 1 ? "alert" : "alerts"}`,
  ];

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl break-words">
            Welcome back, {user.full_name || user.email}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground tabular-nums">
            {statusParts.join(" · ")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            href="/portal"
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-border bg-card px-4 py-2 text-sm font-medium text-foreground shadow-xs transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <IconExternalLink size={16} stroke={1.75} aria-hidden="true" />
            <span>Client Portal</span>
          </Link>
          <Link
            href="/projects"
            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-foreground px-4 py-2 text-sm font-medium text-background shadow-xs transition-colors hover:bg-foreground/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <IconPlus size={16} stroke={2} aria-hidden="true" />
            <span>Manage Projects</span>
          </Link>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left Column: Focus Spotlight + 3 Telemetry Tiles + Recent Inquiries */}
        <div className="min-w-0 space-y-6 lg:col-span-7">
          {/* Operational Focus Spotlight */}
          <section
            aria-label="Operational focus"
            className="rounded-2xl border border-border bg-gradient-to-br from-secondary/10 via-card to-primary/15 p-6 shadow-xs"
          >
            {newestNewInquiry ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <StatusBadge status="NEW" />
                  {(newestNewInquiry.budget_range ||
                    newestNewInquiry.timeline) && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground tabular-nums">
                      <IconClock size={14} stroke={1.75} aria-hidden="true" />
                      <span>
                        {[
                          newestNewInquiry.budget_range,
                          newestNewInquiry.timeline,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </span>
                  )}
                </div>

                <div className="min-w-0 space-y-1.5">
                  <h2 className="font-heading text-xl font-bold text-foreground sm:text-2xl break-words">
                    {newestNewInquiry.name}
                    {newestNewInquiry.company
                      ? ` · ${newestNewInquiry.company}`
                      : ""}
                  </h2>
                  <p className="line-clamp-2 max-w-prose text-sm text-muted-foreground break-words">
                    {newestNewInquiry.project_summary}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <Link
                    href="/inquiries"
                    className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-foreground px-4 py-2 text-sm font-medium text-background transition-colors hover:bg-foreground/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <IconInbox size={16} stroke={1.75} aria-hidden="true" />
                    <span>Triage inquiry</span>
                  </Link>
                  {newestNewInquiry.phone && (
                    <a
                      href={`https://wa.me/${newestNewInquiry.phone.replace(/\D/g, "")}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-border bg-card px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      <IconBrandWhatsapp
                        size={16}
                        stroke={1.75}
                        aria-hidden="true"
                      />
                      <span>Reply on WhatsApp</span>
                    </a>
                  )}
                </div>
              </div>
            ) : overview.active_projects > 0 ? (
              <div className="space-y-4">
                <StatusBadge status="ACTIVE" />
                <div className="min-w-0 space-y-1">
                  <h2 className="font-heading text-xl font-bold text-foreground sm:text-2xl tabular-nums">
                    {overview.active_projects} active client{" "}
                    {overview.active_projects === 1 ? "project" : "projects"} in
                    flight
                  </h2>
                  <p className="text-sm text-muted-foreground tabular-nums">
                    Across {overview.total_clients} client{" "}
                    {overview.total_clients === 1
                      ? "organization"
                      : "organizations"}
                    .
                  </p>
                </div>
                <div className="pt-1">
                  <Link
                    href="/projects"
                    className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-foreground px-4 py-2 text-sm font-medium text-background transition-colors hover:bg-foreground/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <IconBriefcase
                      size={16}
                      stroke={1.75}
                      aria-hidden="true"
                    />
                    <span>Open Projects</span>
                  </Link>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="min-w-0 space-y-1">
                  <h2 className="font-heading text-xl font-bold text-foreground sm:text-2xl">
                    Workspace ready for your next engagement
                  </h2>
                  <p className="max-w-prose text-sm text-muted-foreground">
                    Add a client organization or publish a case study to
                    lerhem.dev.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <Link
                    href="/projects"
                    className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-foreground px-4 py-2 text-sm font-medium text-background transition-colors hover:bg-foreground/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <IconBriefcase
                      size={16}
                      stroke={1.75}
                      aria-hidden="true"
                    />
                    <span>Open Projects</span>
                  </Link>
                  <Link
                    href="/content"
                    className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-border bg-card px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <IconArticle size={16} stroke={1.75} aria-hidden="true" />
                    <span>Open Content Studio</span>
                  </Link>
                </div>
              </div>
            )}
          </section>

          {/* 3 Compact Telemetry Tiles */}
          <section
            aria-label="Workspace metrics"
            className="grid grid-cols-1 gap-4 sm:grid-cols-3"
          >
            <Link
              href="/projects"
              className="group flex min-w-0 flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-5 shadow-xs transition-colors hover:border-secondary/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
                  <IconBriefcase size={18} stroke={1.75} aria-hidden="true" />
                </span>
                <StatusBadge tone="neutral" className="tabular-nums">
                  {overview.total_clients}{" "}
                  {overview.total_clients === 1 ? "client" : "clients"}
                </StatusBadge>
              </div>
              <div>
                <p className="font-heading text-3xl font-bold text-foreground tabular-nums">
                  {overview.active_projects}
                </p>
                <p className="mt-0.5 text-xs font-medium text-muted-foreground">
                  Active projects
                  {(overview.outstanding_invoices_count > 0 ||
                    overview.paid_invoices_count > 0) &&
                    ` · ${overview.outstanding_invoices_count} due / ${overview.paid_invoices_count} paid`}
                </p>
              </div>
            </Link>

            <Link
              href="/inquiries"
              className="group flex min-w-0 flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-5 shadow-xs transition-colors hover:border-secondary/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
                  <IconInbox size={18} stroke={1.75} aria-hidden="true" />
                </span>
                <StatusBadge
                  tone={overview.new_inquiries > 0 ? "primary" : "neutral"}
                  className="tabular-nums"
                >
                  {overview.new_inquiries} new
                </StatusBadge>
              </div>
              <div>
                <p className="font-heading text-3xl font-bold text-foreground tabular-nums">
                  {inquiries.length}
                </p>
                <p className="mt-0.5 text-xs font-medium text-muted-foreground">
                  Total inquiries
                </p>
              </div>
            </Link>

            <Link
              href="/content"
              className="group flex min-w-0 flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-5 shadow-xs transition-colors hover:border-secondary/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
                  <IconArticle size={18} stroke={1.75} aria-hidden="true" />
                </span>
                <StatusBadge tone="secondary" className="tabular-nums">
                  {overview.published_case_studies} cases ·{" "}
                  {overview.published_journal_entries} posts
                </StatusBadge>
              </div>
              <div>
                <p className="font-heading text-3xl font-bold text-foreground tabular-nums">
                  {publishedTotal}
                </p>
                <p className="mt-0.5 text-xs font-medium text-muted-foreground">
                  Published entries
                </p>
              </div>
            </Link>
          </section>

          {/* Recent Inquiries Feed */}
          <section
            aria-labelledby="recent-leads-heading"
            className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs"
          >
            <div className="flex items-center justify-between gap-3 border-b border-border px-6 py-4">
              <div className="flex items-center gap-2.5">
                <IconMailForward
                  size={18}
                  stroke={1.75}
                  className="text-secondary"
                  aria-hidden="true"
                />
                <h2
                  id="recent-leads-heading"
                  className="font-heading text-lg font-bold text-foreground"
                >
                  Recent Inquiries
                </h2>
              </div>
              <Link
                href="/inquiries"
                className="inline-flex shrink-0 items-center gap-1 rounded-md text-sm font-medium text-secondary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <span>View all</span>
                <IconArrowRight size={15} stroke={1.75} aria-hidden="true" />
              </Link>
            </div>

            {inquiries.length === 0 ? (
              <div className="space-y-1 p-6 text-sm text-muted-foreground">
                <p className="font-medium text-foreground">No inquiries yet</p>
                <p>
                  New leads submitted on lerhem.dev/contact will appear here
                  automatically.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {inquiries.slice(0, 5).map((lead) => (
                  <li
                    key={lead.id}
                    className="flex items-start justify-between gap-4 px-6 py-4 transition-colors hover:bg-muted/30"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="font-medium text-foreground break-words">
                        {lead.name}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {lead.email}
                        {lead.company ? ` · ${lead.company}` : ""}
                        {lead.budget_range ? ` · ${lead.budget_range}` : ""}
                      </p>
                      <p className="line-clamp-1 text-sm text-muted-foreground break-words">
                        {lead.project_summary}
                      </p>
                    </div>
                    <StatusBadge status={lead.status} className="shrink-0" />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Right Column: Notification Inbox + Quick Actions */}
        <div className="min-w-0 space-y-6 lg:col-span-5">
          {/* Notification Inbox */}
          <section
            aria-labelledby="notifications-heading"
            className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-6 py-4">
              <div className="flex items-center gap-2.5">
                <IconBell
                  size={18}
                  stroke={1.75}
                  className="text-secondary"
                  aria-hidden="true"
                />
                <h2
                  id="notifications-heading"
                  className="font-heading text-lg font-bold text-foreground"
                >
                  Notifications
                </h2>
              </div>
              <div className="flex items-center gap-2">
                {overview.unread_notifications > 0 && (
                  <form action={markAllNotificationsReadAction}>
                    <SubmitButton
                      variant="ghost"
                      size="sm"
                      pendingLabel="Clearing…"
                      className="min-h-8 px-2.5 text-xs"
                    >
                      <IconCheck size={13} stroke={2} aria-hidden="true" />
                      <span>Mark all read</span>
                    </SubmitButton>
                  </form>
                )}
                <StatusBadge
                  tone={overview.unread_notifications > 0 ? "primary" : "neutral"}
                  className="tabular-nums"
                >
                  {overview.unread_notifications} unread
                </StatusBadge>
              </div>
            </div>

            {notifications.length === 0 ? (
              <div className="space-y-1 p-6 text-sm text-muted-foreground">
                <p className="font-medium text-foreground">All caught up</p>
                <p>
                  Repo Watchdog alerts, client task comments, and new leads
                  appear here.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {notifications.slice(0, 6).map((item) => {
                  const isCritical = item.severity === "CRITICAL";
                  return (
                    <li
                      key={item.id}
                      className={`px-6 py-4 transition-colors ${
                        item.is_read ? "opacity-70" : "bg-muted/15"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <span
                          className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted ${
                            isCritical ? "text-destructive" : "text-secondary"
                          }`}
                        >
                          {isCritical ? (
                            <IconAlertTriangle
                              size={16}
                              stroke={1.75}
                              aria-hidden="true"
                            />
                          ) : (
                            <IconBolt
                              size={16}
                              stroke={1.75}
                              aria-hidden="true"
                            />
                          )}
                        </span>

                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <StatusBadge
                              status={item.category}
                              tone={isCritical ? "destructive" : "neutral"}
                            >
                              {formatStatusLabel(item.category)}
                            </StatusBadge>
                            {item.channels_delivered.length > 0 && (
                              <span className="text-xs text-muted-foreground">
                                via {item.channels_delivered.join(", ")}
                              </span>
                            )}
                          </div>
                          <h3 className="text-sm font-semibold text-foreground break-words">
                            {item.action_url ? (
                              <Link
                                href={item.action_url}
                                className="inline-flex items-center gap-1 hover:text-secondary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                              >
                                <span>{item.title}</span>
                                <IconArrowRight
                                  size={13}
                                  stroke={1.75}
                                  aria-hidden="true"
                                />
                              </Link>
                            ) : (
                              item.title
                            )}
                          </h3>
                          <p className="text-xs text-muted-foreground break-words">
                            {item.body}
                          </p>
                          {!item.is_read && (
                            <form
                              action={markNotificationReadAction}
                              className="pt-1"
                            >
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
                                className="min-h-9 px-2.5 text-xs"
                              >
                                <IconCheck
                                  size={14}
                                  stroke={2}
                                  aria-hidden="true"
                                />
                                <span>Mark read</span>
                              </SubmitButton>
                            </form>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Quick Operator Actions */}
          <section
            aria-labelledby="quick-actions-heading"
            className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs"
          >
            <div className="border-b border-border px-6 py-4">
              <h2
                id="quick-actions-heading"
                className="font-heading text-lg font-bold text-foreground"
              >
                Quick Actions
              </h2>
            </div>

            <ul className="divide-y divide-border">
              {quickActions.map((action) => {
                const Icon = action.icon;
                return (
                  <li key={action.href}>
                    <Link
                      href={action.href}
                      className="group flex items-center gap-3.5 px-6 py-4 transition-colors hover:bg-muted/40 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring"
                    >
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground transition-colors group-hover:bg-background">
                        <Icon size={18} stroke={1.75} aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-foreground">
                          {action.title}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {action.description}
                        </p>
                      </div>
                      <IconChevronRight
                        size={16}
                        stroke={1.75}
                        className="shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
                        aria-hidden="true"
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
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
