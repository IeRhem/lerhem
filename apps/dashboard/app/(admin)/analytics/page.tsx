import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  IconActivityHeartbeat,
  IconChartBar,
  IconChecklist,
  IconCoin,
  IconEye,
  IconRadar,
  IconUsers,
} from "@tabler/icons-react";
import { createApiClient } from "@lerhem/api-client";
import { Card } from "@lerhem/ui";
import { StatusBadge } from "@/components/StatusBadge";
import { formatMoney } from "@/lib/formatters";
import { requireAdminSession } from "@/lib/session";

export const metadata: Metadata = {
  title: "Analytics | leRhem Portal",
};

async function AnalyticsData({
  searchParams,
}: {
  searchParams: Promise<{ days?: string }>;
}) {
  const [{ accessToken }, params] = await Promise.all([
    requireAdminSession(),
    searchParams,
  ]);
  const parsedDays = Number(params.days);
  const days =
    parsedDays === 7 || parsedDays === 30 || parsedDays === 90
      ? parsedDays
      : 30;

  const data = await createApiClient({ accessToken }).adminGetAnalyticsSummary(
    days,
  );

  const maxDailyViews = Math.max(
    1,
    ...data.traffic.daily_views.map((d) => d.views),
  );

  const funnelSteps = [
    { label: "Total Inquiries", count: data.funnel.total_inquiries },
    { label: "In Review", count: data.funnel.in_review },
    { label: "Proposals Created", count: data.funnel.total_proposals },
    { label: "Proposals Accepted", count: data.funnel.accepted_proposals },
    { label: "Converted Clients", count: data.funnel.converted },
  ];
  const maxFunnel = Math.max(1, ...funnelSteps.map((s) => s.count));

  return (
    <div className="space-y-8">
      {/* Window Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs font-medium text-muted-foreground">
          Traffic window: last {days} days · Business metrics: all-time
        </p>
        <div className="inline-flex gap-1 rounded-xl border border-border bg-card p-1 shadow-xs">
          {[7, 30, 90].map((d) => (
            <Link
              key={d}
              href={`/analytics?days=${d}`}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                days === d
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              {d}d
            </Link>
          ))}
        </div>
      </div>

      {/* Multi-Currency Revenue */}
      <section aria-labelledby="revenue-heading" className="space-y-3">
        <div className="flex items-center gap-2">
          <IconCoin
            size={18}
            stroke={1.75}
            className="text-secondary"
            aria-hidden="true"
          />
          <h2
            id="revenue-heading"
            className="font-heading text-lg font-bold text-foreground"
          >
            Revenue &amp; Receivables (by Currency)
          </h2>
        </div>

        {data.revenue_by_currency.length === 0 ? (
          <Card className="p-6 text-sm text-muted-foreground">
            No milestone or standalone invoices recorded yet. Create a proposal
            or invoice in{" "}
            <Link href="/billing" className="font-medium text-secondary hover:underline">
              Billing
            </Link>{" "}
            to populate revenue analytics.
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {data.revenue_by_currency.map((row) => (
              <Card key={row.currency} className="space-y-3 p-5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-sm font-bold text-foreground">
                    {row.currency}
                  </span>
                  {row.overdue > 0 && (
                    <StatusBadge tone="destructive">
                      {formatMoney(row.overdue, row.currency)} overdue
                    </StatusBadge>
                  )}
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Collected</p>
                  <p className="font-heading text-2xl font-bold text-foreground tabular-nums">
                    {formatMoney(row.collected, row.currency)}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2 border-t border-border pt-3 text-xs tabular-nums">
                  <div>
                    <p className="text-muted-foreground">Outstanding</p>
                    <p className="font-semibold text-secondary">
                      {formatMoney(row.outstanding, row.currency)}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Draft</p>
                    <p className="font-semibold text-foreground">
                      {formatMoney(row.draft, row.currency)}
                    </p>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Funnel + Delivery Velocity + Ops Health */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="space-y-4 p-6">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-heading text-base font-bold text-foreground">
              <IconUsers size={17} className="text-secondary" aria-hidden="true" />
              <span>Conversion Funnel</span>
            </h2>
            <StatusBadge tone="primary" className="tabular-nums">
              {data.funnel.conversion_rate_percent}% conv.
            </StatusBadge>
          </div>

          <div className="space-y-3">
            {funnelSteps.map((step) => {
              const pct = Math.round((step.count / maxFunnel) * 100);
              return (
                <div key={step.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">{step.label}</span>
                    <span className="font-mono font-semibold text-foreground tabular-nums">
                      {step.count}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-secondary"
                      style={{ width: `${Math.max(step.count > 0 ? 6 : 0, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <p className="border-t border-border pt-3 text-xs text-muted-foreground tabular-nums">
            Proposal win rate:{" "}
            <strong className="text-foreground">
              {data.funnel.proposal_win_rate_percent}%
            </strong>
          </p>
        </Card>

        <Card className="space-y-4 p-6">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-heading text-base font-bold text-foreground">
              <IconChecklist
                size={17}
                className="text-secondary"
                aria-hidden="true"
              />
              <span>Delivery Velocity</span>
            </h2>
            <StatusBadge tone="secondary" className="tabular-nums">
              {data.delivery.task_completion_rate_percent}% tasks done
            </StatusBadge>
          </div>

          <dl className="grid grid-cols-2 gap-4 text-xs tabular-nums">
            <div className="rounded-xl border border-border bg-muted/20 p-3">
              <dt className="text-muted-foreground">Active Projects</dt>
              <dd className="mt-1 font-heading text-2xl font-bold text-foreground">
                {data.delivery.active_projects}
              </dd>
            </div>
            <div className="rounded-xl border border-border bg-muted/20 p-3">
              <dt className="text-muted-foreground">Completed Projects</dt>
              <dd className="mt-1 font-heading text-2xl font-bold text-foreground">
                {data.delivery.completed_projects}
              </dd>
            </div>
            <div className="rounded-xl border border-border bg-muted/20 p-3">
              <dt className="text-muted-foreground">Milestones Done</dt>
              <dd className="mt-1 font-heading text-2xl font-bold text-foreground">
                {data.delivery.completed_milestones}/{data.delivery.total_milestones}
              </dd>
            </div>
            <div className="rounded-xl border border-border bg-muted/20 p-3">
              <dt className="text-muted-foreground">Tasks Done</dt>
              <dd className="mt-1 font-heading text-2xl font-bold text-foreground">
                {data.delivery.done_tasks}/{data.delivery.total_tasks}
              </dd>
            </div>
          </dl>
        </Card>

        <Card className="space-y-4 p-6">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-heading text-base font-bold text-foreground">
              <IconRadar size={17} className="text-secondary" aria-hidden="true" />
              <span>Security &amp; Uptime</span>
            </h2>
            <Link
              href="/repos"
              className="text-xs font-medium text-secondary hover:underline"
            >
              Open Watchdog &rarr;
            </Link>
          </div>

          <dl className="space-y-3 text-xs tabular-nums">
            <div className="flex items-center justify-between rounded-xl border border-border bg-muted/20 px-3.5 py-2.5">
              <dt className="text-muted-foreground">Tracked Repositories</dt>
              <dd className="font-mono font-bold text-foreground">
                {data.ops_health.tracked_repos}
              </dd>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-border bg-muted/20 px-3.5 py-2.5">
              <dt className="text-muted-foreground">Open Vulnerability Alerts</dt>
              <dd>
                <StatusBadge
                  tone={
                    data.ops_health.critical_or_high_alerts > 0
                      ? "destructive"
                      : "neutral"
                  }
                >
                  {data.ops_health.open_security_alerts} ({data.ops_health.critical_or_high_alerts}{" "}
                  high/crit)
                </StatusBadge>
              </dd>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-border bg-muted/20 px-3.5 py-2.5">
              <dt className="flex items-center gap-1.5 text-muted-foreground">
                <IconActivityHeartbeat size={14} aria-hidden="true" />
                <span>Monitored Endpoints</span>
              </dt>
              <dd>
                <StatusBadge
                  tone={
                    data.ops_health.endpoints_down > 0
                      ? "destructive"
                      : "primary"
                  }
                >
                  {data.ops_health.endpoints_up} up ·{" "}
                  {data.ops_health.endpoints_down} down
                </StatusBadge>
              </dd>
            </div>
          </dl>
        </Card>
      </div>

      {/* First-Party Portfolio Traffic (lerhem.dev) */}
      <section aria-labelledby="traffic-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="traffic-heading"
            className="flex items-center gap-2 font-heading text-lg font-bold text-foreground"
          >
            <IconChartBar
              size={18}
              stroke={1.75}
              className="text-secondary"
              aria-hidden="true"
            />
            <span>Portfolio Traffic (lerhem.dev · {days}d)</span>
          </h2>
          <div className="flex items-center gap-3 text-xs tabular-nums">
            <StatusBadge
              tone="secondary"
              icon={<IconEye size={13} aria-hidden="true" />}
            >
              {data.traffic.total_views} views
            </StatusBadge>
            <StatusBadge tone="neutral">
              {data.traffic.unique_visitors} unique visitors
            </StatusBadge>
          </div>
        </div>

        <Card className="p-6">
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">
              Daily Page Views
            </p>
            <svg
              role="img"
              aria-label={`Daily page views over the last ${days} days`}
              viewBox={`0 0 ${Math.max(100, data.traffic.daily_views.length * 14)} 100`}
              className="h-32 w-full"
              preserveAspectRatio="none"
            >
              {data.traffic.daily_views.map((point, idx) => {
                const barH = Math.max(
                  point.views > 0 ? 6 : 2,
                  Math.round((point.views / maxDailyViews) * 92),
                );
                return (
                  <rect
                    key={point.date}
                    x={idx * 14 + 2}
                    y={96 - barH}
                    width={10}
                    height={barH}
                    rx={2}
                    className={
                      point.views > 0 ? "fill-secondary" : "fill-muted"
                    }
                  >
                    <title>
                      {point.date}: {point.views} views
                    </title>
                  </rect>
                );
              })}
            </svg>
            <details className="pt-2 text-xs">
              <summary className="cursor-pointer font-medium text-muted-foreground hover:text-foreground">
                View daily counts table ({data.traffic.daily_views.length} days)
              </summary>
              <div className="mt-2 max-h-56 overflow-y-auto rounded-xl border border-border">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border bg-muted/40 text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 font-medium">Date</th>
                      <th className="px-3 py-2 font-medium text-right">Views</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {data.traffic.daily_views.map((point) => (
                      <tr key={`row-${point.date}`}>
                        <td className="px-3 py-1.5 font-mono text-foreground tabular-nums">
                          {point.date}
                        </td>
                        <td className="px-3 py-1.5 text-right font-mono text-muted-foreground tabular-nums">
                          {point.views}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </div>
        </Card>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card className="p-5">
            <h3 className="font-heading text-sm font-bold text-foreground">
              Top Pages
            </h3>
            {data.traffic.top_pages.length === 0 ? (
              <p className="mt-3 text-xs text-muted-foreground">
                Page views from lerhem.dev will appear here automatically.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-border/70 text-xs">
                {data.traffic.top_pages.map((p) => (
                  <li
                    key={p.label}
                    className="flex items-center justify-between py-2"
                  >
                    <span className="truncate font-mono text-foreground">
                      {p.label}
                    </span>
                    <span className="font-mono font-semibold text-muted-foreground tabular-nums">
                      {p.views}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="p-5">
            <h3 className="font-heading text-sm font-bold text-foreground">
              Top Referrers
            </h3>
            {data.traffic.top_referrers.length === 0 ? (
              <p className="mt-3 text-xs text-muted-foreground">
                External referrer domains will appear here as visitors arrive.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-border/70 text-xs">
                {data.traffic.top_referrers.map((r) => (
                  <li
                    key={r.label}
                    className="flex items-center justify-between py-2"
                  >
                    <span className="truncate font-mono text-foreground">
                      {r.label}
                    </span>
                    <span className="font-mono font-semibold text-muted-foreground tabular-nums">
                      {r.views}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </section>
    </div>
  );
}

export default function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ days?: string }>;
}) {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Analytics
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Multi-currency revenue, inquiry-to-client funnel, delivery velocity,
          and first-party lerhem.dev traffic.
        </p>
      </header>
      <Suspense
        fallback={
          <div
            role="status"
            aria-busy="true"
            className="h-56 animate-pulse rounded-2xl border border-border bg-card"
          />
        }
      >
        <AnalyticsData searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
