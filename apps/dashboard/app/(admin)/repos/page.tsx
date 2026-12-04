import type { Metadata } from "next";
import { Suspense } from "react";
import { createApiClient } from "@lerhem/api-client";
import { requireAdminSession } from "@/lib/session";
import ReposManagerClient from "./ReposManagerClient";

export const metadata: Metadata = {
  title: "Repos & Watchdog | leRhem Portal",
};

async function ReposData({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const [{ accessToken }, params] = await Promise.all([
    requireAdminSession(),
    searchParams,
  ]);
  const api = createApiClient({ accessToken });
  const [repos, alerts, monitors] = await Promise.all([
    api.adminListTrackedRepos(),
    api.adminListSecurityAlerts(),
    api.adminListUptimeMonitors(),
  ]);

  const initialTab =
    params.tab === "alerts" || params.tab === "uptime" ? params.tab : "repos";

  return (
    <ReposManagerClient
      repos={repos}
      alerts={alerts}
      monitors={monitors}
      initialTab={initialTab}
    />
  );
}

export default function ReposPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Repositories &amp; Watchdog
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Monitor GitHub repositories, inspect npm &amp; Python packages, track
          OSV vulnerabilities, and watch live endpoint uptime.
        </p>
      </header>
      <Suspense
        fallback={
          <div
            role="status"
            aria-busy="true"
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-28 animate-pulse rounded-2xl border border-border bg-card"
              />
            ))}
          </div>
        }
      >
        <ReposData searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
