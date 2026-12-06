"use client";

import { useActionState, useId, useMemo, useState, useTransition } from "react";
import {
  IconActivityHeartbeat,
  IconAlertTriangle,
  IconBrandGithub,
  IconCheck,
  IconClockPause,
  IconExternalLink,
  IconEyeOff,
  IconPackage,
  IconPlus,
  IconRadar,
  IconRefresh,
  IconSearch,
  IconShieldCheck,
  IconTrash,
} from "@tabler/icons-react";
import type {
  EndpointMonitorOut,
  SecurityAlertOut,
  TrackedRepositorySummaryOut,
} from "@lerhem/api-client";
import { Button, Card, Input, ModalDialog } from "@lerhem/ui";
import {
  checkUptimeMonitorAction,
  createUptimeMonitorAction,
  deleteUptimeMonitorAction,
  scanAllTrackedReposAction,
  scanTrackedRepoAction,
  syncTrackedReposAction,
  syncUptimeMonitorsAction,
  toggleRepoMonitoringAction,
  updateSecurityAlertStatusAction,
  type RepoActionResult,
} from "@/app/actions/repos";
import { StatusBadge, type StatusTone } from "@/components/StatusBadge";
import SubmitButton from "@/components/SubmitButton";
import { formatUtcDateTime } from "@/lib/formatters";
import RepoDetailModal from "./RepoDetailModal";

type ActiveTab = "repos" | "alerts" | "uptime";

function severityTone(severity: string): StatusTone {
  switch (severity) {
    case "CRITICAL":
    case "HIGH":
      return "destructive";
    case "MODERATE":
      return "secondary";
    default:
      return "neutral";
  }
}

const initialMonitorState: RepoActionResult = { ok: false };

export default function ReposManagerClient({
  repos,
  alerts,
  monitors,
  initialTab = "repos",
  reposError = null,
  alertsError = null,
  monitorsError = null,
}: {
  repos: TrackedRepositorySummaryOut[];
  alerts: SecurityAlertOut[];
  monitors: EndpointMonitorOut[];
  initialTab?: ActiveTab;
  reposError?: string | null;
  alertsError?: string | null;
  monitorsError?: string | null;
}) {
  const searchId = useId();
  const [activeTab, setActiveTab] = useState<ActiveTab>(initialTab);
  const [query, setQuery] = useState("");
  const [alertFilter, setAlertFilter] = useState<"OPEN" | "ALL">("OPEN");
  const [selectedRepo, setSelectedRepo] = useState<{
    id: string;
    fullName: string;
  } | null>(null);
  const [addMonitorOpen, setAddMonitorOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [scanningId, setScanningId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<RepoActionResult | null>(null);

  const [monitorFormState, monitorFormAction] = useActionState(
    createUptimeMonitorAction,
    initialMonitorState,
  );

  const openAlerts = useMemo(
    () => alerts.filter((a) => a.status === "OPEN"),
    [alerts],
  );
  const activeMonitors = useMemo(
    () => monitors.filter((m) => m.is_active),
    [monitors],
  );
  const healthyMonitors = useMemo(
    () => activeMonitors.filter((m) => m.is_up === true),
    [activeMonitors],
  );
  const downMonitors = useMemo(
    () => activeMonitors.filter((m) => m.is_up === false),
    [activeMonitors],
  );
  const pendingMonitors = useMemo(
    () => activeMonitors.filter((m) => m.is_up === null || m.is_up === undefined),
    [activeMonitors],
  );
  const totalOutdated = useMemo(
    () => repos.reduce((sum, r) => sum + r.outdated_dependencies, 0),
    [repos],
  );

  const filteredRepos = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return repos;
    return repos.filter((r) =>
      [r.full_name, r.description, r.primary_language, ...r.linked_project_names]
        .join(" ")
        .toLowerCase()
        .includes(q),
    );
  }, [repos, query]);

  const filteredAlerts = useMemo(() => {
    return alertFilter === "OPEN" ? openAlerts : alerts;
  }, [alerts, openAlerts, alertFilter]);

  function runAction(fn: () => Promise<RepoActionResult>) {
    setFeedback(null);
    startTransition(async () => {
      const res = await fn();
      setFeedback(res);
    });
  }

  function handleScanOne(repoId: string) {
    setScanningId(repoId);
    setFeedback(null);
    startTransition(async () => {
      const res = await scanTrackedRepoAction(repoId);
      setFeedback(res);
      setScanningId(null);
    });
  }

  return (
    <div className="space-y-6">
      {/* Summary Metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <p className="text-xs font-medium text-muted-foreground">
            Tracked Repositories
          </p>
          <p className="mt-2 font-heading text-3xl font-bold text-foreground tabular-nums">
            {repos.length}
          </p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            {repos.filter((r) => r.is_monitored).length} actively monitored
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium text-muted-foreground">
            Open Security Alerts
          </p>
          <p className="mt-2 font-heading text-3xl font-bold text-foreground tabular-nums">
            {openAlerts.length}
          </p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            {
              openAlerts.filter(
                (a) => a.severity === "CRITICAL" || a.severity === "HIGH",
              ).length
            }{" "}
            critical / high
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium text-muted-foreground">
            Outdated Packages
          </p>
          <p className="mt-2 font-heading text-3xl font-bold text-foreground tabular-nums">
            {totalOutdated}
          </p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            {repos.reduce((sum, r) => sum + r.major_upgrades_count, 0)} major
            upgrades
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium text-muted-foreground">
            Endpoint Uptime
          </p>
          <p className="mt-2 font-heading text-3xl font-bold text-foreground tabular-nums">
            {healthyMonitors.length}/{monitors.length}
          </p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            {monitors.length === 0
              ? "No endpoints configured"
              : downMonitors.length > 0
                ? `${downMonitors.length} down${pendingMonitors.length > 0 ? ` · ${pendingMonitors.length} pending` : ""}`
                : pendingMonitors.length > 0
                  ? `${pendingMonitors.length} pending first check`
                  : "All monitored endpoints healthy"}
          </p>
        </Card>
      </div>

      {/* Tabs + Global Actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="tablist"
          aria-label="Repository Watchdog views"
          className="inline-flex flex-wrap gap-1 rounded-xl border border-border bg-card p-1 shadow-xs"
        >
          {(
            [
              {
                id: "repos",
                label: `Repositories (${repos.length})`,
                icon: IconBrandGithub,
              },
              {
                id: "alerts",
                label: `Security Alerts (${openAlerts.length})`,
                icon: IconAlertTriangle,
              },
              {
                id: "uptime",
                label: `Uptime & SSL (${monitors.length})`,
                icon: IconActivityHeartbeat,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                  selected
                    ? "bg-foreground text-background shadow-xs"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <Icon size={15} stroke={1.75} aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeTab === "uptime" ? (
            <>
              <Button
                variant="outline"
                size="sm"
                disabled={pending}
                onClick={() => runAction(syncUptimeMonitorsAction)}
              >
                <IconRefresh size={15} stroke={1.75} aria-hidden="true" />
                <span>Sync &amp; Check All</span>
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => setAddMonitorOpen(true)}
              >
                <IconPlus size={15} stroke={2} aria-hidden="true" />
                <span>Add Endpoint</span>
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="outline"
                size="sm"
                disabled={pending}
                onClick={() => runAction(syncTrackedReposAction)}
              >
                <IconRefresh size={15} stroke={1.75} aria-hidden="true" />
                <span>Sync GitHub</span>
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={pending || repos.length === 0}
                onClick={() => runAction(scanAllTrackedReposAction)}
              >
                <IconRadar size={15} stroke={1.75} aria-hidden="true" />
                <span>Scan All Monitored</span>
              </Button>
            </>
          )}
        </div>
      </div>

      {feedback?.message && (
        <div
          role={feedback.ok ? "status" : "alert"}
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.ok
              ? "border-secondary/30 bg-secondary/10 text-foreground"
              : "border-destructive/30 bg-destructive/10 text-destructive"
          }`}
        >
          {feedback.message}
        </div>
      )}

      {/* TAB 1: Repositories */}
      {activeTab === "repos" && (
        <div className="space-y-4">
          {repos.length > 0 && (
            <div className="flex h-10 max-w-md items-center gap-2 rounded-xl border border-border bg-card px-3 shadow-xs focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-ring">
              <IconSearch
                size={16}
                className="shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <label htmlFor={searchId} className="visually-hidden">
                Filter repositories
              </label>
              <input
                id={searchId}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.currentTarget.value)}
                placeholder="Filter by repo, language, or client project…"
                className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
              />
            </div>
          )}

          {reposError ? (
            <Card
              role="alert"
              className="border-destructive/30 bg-destructive/5 p-6 text-sm text-destructive"
            >
              {reposError}
            </Card>
          ) : filteredRepos.length === 0 ? (
            <Card className="space-y-3 p-8 text-sm text-muted-foreground">
              <p className="font-medium text-foreground">
                {repos.length === 0
                  ? "No repositories synced yet"
                  : "No matching repositories"}
              </p>
              <p className="max-w-prose">
                Click <strong>Sync GitHub</strong> to import your repositories,
                then run a scan to inventory npm &amp; Python packages and check
                for compromised versions via OSV.dev.
              </p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {filteredRepos.map((repo) => (
                <Card
                  key={repo.id}
                  className="flex flex-col justify-between gap-4 p-5"
                >
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <a
                            href={repo.html_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 font-mono text-sm font-semibold text-foreground hover:text-secondary hover:underline"
                          >
                            <IconBrandGithub size={15} aria-hidden="true" />
                            <span className="truncate">{repo.full_name}</span>
                            <IconExternalLink
                              size={12}
                              className="text-muted-foreground"
                              aria-hidden="true"
                            />
                          </a>
                          {repo.is_private && (
                            <StatusBadge tone="neutral">Private</StatusBadge>
                          )}
                          {repo.primary_language && (
                            <StatusBadge tone="outline">
                              {repo.primary_language}
                            </StatusBadge>
                          )}
                        </div>
                        {repo.description && (
                          <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                            {repo.description}
                          </p>
                        )}
                      </div>

                      {repo.open_alerts_count > 0 ? (
                        <StatusBadge tone="destructive">
                          {repo.open_alerts_count} alert
                          {repo.open_alerts_count === 1 ? "" : "s"}
                        </StatusBadge>
                      ) : repo.last_scan_status === "ERROR" ? (
                        <StatusBadge tone="destructive">Scan Error</StatusBadge>
                      ) : repo.last_scan_status === "OK" && repo.last_scanned_at ? (
                        <StatusBadge tone="primary">Clean</StatusBadge>
                      ) : (
                        <StatusBadge tone="neutral">Unscanned</StatusBadge>
                      )}
                    </div>

                    {repo.linked_project_names.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="text-muted-foreground">
                          Client project:
                        </span>
                        {repo.linked_project_names.map((projName) => (
                          <StatusBadge key={projName} tone="secondary">
                            {projName}
                          </StatusBadge>
                        ))}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground tabular-nums">
                      <span>{repo.total_dependencies} packages</span>
                      <span>{repo.outdated_dependencies} outdated</span>
                      <span>{repo.major_upgrades_count} major</span>
                      {repo.last_scanned_at && (
                        <span>
                          Scanned {formatUtcDateTime(repo.last_scanned_at)}
                        </span>
                      )}
                    </div>

                    {repo.last_scan_error && (
                      <p className="rounded-lg bg-destructive/10 px-2.5 py-1.5 text-xs text-destructive">
                        {repo.last_scan_error}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                    <label
                      className={`inline-flex items-center gap-2 text-xs font-medium text-muted-foreground ${
                        repo.is_archived ? "cursor-not-allowed opacity-60" : "cursor-pointer"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={
                          !repo.is_archived &&
                          repo.is_monitored &&
                          repo.auto_scan_enabled
                        }
                        disabled={repo.is_archived || pending}
                        onChange={(e) =>
                          runAction(() =>
                            toggleRepoMonitoringAction(
                              repo.id,
                              e.currentTarget.checked,
                            ),
                          )
                        }
                        className="size-4 accent-secondary"
                      />
                      <span>
                        {repo.is_archived
                          ? "Daily watchdog (Archived)"
                          : "Daily watchdog"}
                      </span>
                    </label>

                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setSelectedRepo({
                            id: repo.id,
                            fullName: repo.full_name,
                          })
                        }
                      >
                        <IconPackage size={14} aria-hidden="true" />
                        <span>Packages</span>
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={pending}
                        onClick={() => handleScanOne(repo.id)}
                      >
                        <IconRadar size={14} aria-hidden="true" />
                        <span>
                          {scanningId === repo.id ? "Scanning…" : "Scan"}
                        </span>
                      </Button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Security Alerts */}
      {activeTab === "alerts" && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            {(["OPEN", "ALL"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setAlertFilter(f)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                  alertFilter === f
                    ? "border-foreground bg-foreground text-background"
                    : "border-border bg-card text-muted-foreground hover:text-foreground"
                }`}
              >
                {f === "OPEN" ? `Open (${openAlerts.length})` : `All (${alerts.length})`}
              </button>
            ))}
          </div>

          {alertsError ? (
            <Card
              role="alert"
              className="border-destructive/30 bg-destructive/5 p-6 text-sm text-destructive"
            >
              {alertsError}
            </Card>
          ) : filteredAlerts.length === 0 ? (
            <Card className="flex items-center gap-3 p-8 text-sm text-muted-foreground">
              <IconShieldCheck
                size={20}
                className="text-secondary"
                aria-hidden="true"
              />
              <div>
                <p className="font-medium text-foreground">
                  No vulnerability alerts in this view
                </p>
                <p>
                  Compromised or vulnerable packages detected by OSV.dev will
                  appear here and notify you automatically.
                </p>
              </div>
            </Card>
          ) : (
            <ul className="space-y-3">
              {filteredAlerts.map((alert) => (
                <li key={alert.id}>
                  <Card className="space-y-3 p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge tone={severityTone(alert.severity)}>
                            {alert.severity}
                          </StatusBadge>
                          {(alertFilter === "ALL" || alert.status !== "OPEN") && (
                            <StatusBadge tone="neutral">
                              {alert.status}
                            </StatusBadge>
                          )}
                          <StatusBadge tone="outline">
                            {alert.repository_full_name}
                          </StatusBadge>
                          <span className="font-mono text-xs font-semibold text-foreground">
                            {alert.package_name} ({alert.affected_version || "?"})
                          </span>
                          <span className="font-mono text-xs text-muted-foreground">
                            {alert.advisory_id}
                          </span>
                        </div>
                        <p className="text-sm font-medium text-foreground">
                          {alert.title}
                        </p>
                        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                          {alert.fixed_version && (
                            <span>
                              Upgrade to:{" "}
                              <strong className="font-mono text-foreground">
                                {alert.fixed_version}
                              </strong>
                            </span>
                          )}
                          {alert.reference_url && (
                            <a
                              href={alert.reference_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-secondary hover:underline"
                            >
                              <span>View Advisory</span>
                              <IconExternalLink size={12} aria-hidden="true" />
                            </a>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {alert.status === "IGNORED" && (
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={pending}
                            onClick={() =>
                              runAction(() =>
                                updateSecurityAlertStatusAction(
                                  alert.id,
                                  "OPEN",
                                ),
                              )
                            }
                          >
                            <IconRefresh size={14} aria-hidden="true" />
                            <span>Reopen</span>
                          </Button>
                        )}
                        {alert.status !== "SNOOZED" && (
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={pending}
                            onClick={() =>
                              runAction(() =>
                                updateSecurityAlertStatusAction(
                                  alert.id,
                                  "SNOOZED",
                                  7,
                                ),
                              )
                            }
                          >
                            <IconClockPause size={14} aria-hidden="true" />
                            <span>Snooze 7d</span>
                          </Button>
                        )}
                        {alert.status !== "IGNORED" && (
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={pending}
                            onClick={() =>
                              runAction(() =>
                                updateSecurityAlertStatusAction(
                                  alert.id,
                                  "IGNORED",
                                ),
                              )
                            }
                          >
                            <IconEyeOff size={14} aria-hidden="true" />
                            <span>Ignore</span>
                          </Button>
                        )}
                        {alert.status !== "RESOLVED" && (
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={pending}
                            onClick={() =>
                              runAction(() =>
                                updateSecurityAlertStatusAction(
                                  alert.id,
                                  "RESOLVED",
                                ),
                              )
                            }
                          >
                            <IconCheck size={14} aria-hidden="true" />
                            <span>Resolve</span>
                          </Button>
                        )}
                      </div>
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* TAB 3: Uptime & SSL */}
      {activeTab === "uptime" && (
        <div className="space-y-4">
          {monitorsError ? (
            <Card
              role="alert"
              className="border-destructive/30 bg-destructive/5 p-6 text-sm text-destructive"
            >
              {monitorsError}
            </Card>
          ) : monitors.length === 0 ? (
            <Card className="space-y-2 p-8 text-sm text-muted-foreground">
              <p className="font-medium text-foreground">
                No endpoints monitored yet
              </p>
              <p>
                Click <strong>Sync &amp; Check All</strong> to automatically
                monitor every client project&apos;s staging and production URLs,
                or add a custom endpoint.
              </p>
            </Card>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-xs">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                  <tr>
                    <th className="px-5 py-3 font-medium">Endpoint</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">Latency</th>
                    <th className="px-4 py-3 font-medium">SSL Expiry</th>
                    <th className="px-4 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {monitors.map((m) => (
                    <tr key={m.id} className="hover:bg-muted/20">
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-foreground">{m.label}</p>
                        <a
                          href={m.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-mono text-xs text-muted-foreground hover:text-secondary hover:underline"
                        >
                          <span>{m.url}</span>
                          <IconExternalLink size={11} aria-hidden="true" />
                        </a>
                      </td>
                      <td className="px-4 py-3.5">
                        {!m.is_active ? (
                          <StatusBadge tone="neutral">Inactive</StatusBadge>
                        ) : m.is_up === true ? (
                          <StatusBadge tone="primary">
                            UP · {m.last_status_code}
                          </StatusBadge>
                        ) : m.is_up === false ? (
                          <StatusBadge tone="destructive">
                            DOWN · {m.last_error || m.last_status_code || "Err"}
                          </StatusBadge>
                        ) : (
                          <StatusBadge tone="neutral">Pending</StatusBadge>
                        )}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-muted-foreground tabular-nums">
                        {m.last_latency_ms ? `${m.last_latency_ms} ms` : "—"}
                      </td>
                      <td className="px-4 py-3.5 text-xs tabular-nums">
                        {m.ssl_days_remaining !== null &&
                        m.ssl_days_remaining !== undefined ? (
                          <StatusBadge
                            tone={
                              m.ssl_days_remaining <= 14
                                ? "destructive"
                                : "neutral"
                            }
                          >
                            {m.ssl_days_remaining}d left
                          </StatusBadge>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={pending}
                            onClick={() =>
                              runAction(() => checkUptimeMonitorAction(m.id))
                            }
                          >
                            <IconRefresh size={13} aria-hidden="true" />
                            <span>Check</span>
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={pending}
                            aria-label={`Delete monitor ${m.label}`}
                            onClick={() =>
                              runAction(() => deleteUptimeMonitorAction(m.id))
                            }
                            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                          >
                            <IconTrash size={14} aria-hidden="true" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <RepoDetailModal
        repoId={selectedRepo?.id ?? null}
        repoName={selectedRepo?.fullName ?? ""}
        onClose={() => setSelectedRepo(null)}
      />

      <ModalDialog
        open={addMonitorOpen}
        onClose={() => setAddMonitorOpen(false)}
        title="Add Uptime Monitor"
        description="Track HTTP availability, response latency, and TLS certificate expiry."
      >
        <form action={monitorFormAction} className="space-y-4">
          {monitorFormState.message && (
            <div
              role={monitorFormState.ok ? "status" : "alert"}
              className={`rounded-xl border p-3 text-xs font-medium ${
                monitorFormState.ok
                  ? "border-secondary/30 bg-secondary/10 text-foreground"
                  : "border-destructive/30 bg-destructive/10 text-destructive"
              }`}
            >
              {monitorFormState.message}
            </div>
          )}
          <Input
            name="label"
            label="Endpoint label"
            placeholder="e.g. lerhem.dev Production"
            required
          />
          <Input
            name="url"
            type="url"
            label="URL"
            placeholder="https://lerhem.dev"
            required
          />
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="monitor-env"
              className="text-sm font-medium text-foreground"
            >
              Environment
            </label>
            <select
              id="monitor-env"
              name="environment"
              defaultValue="PRODUCTION"
              className="form-control rounded-xl border border-input bg-background px-3 py-2.5 text-sm text-foreground"
            >
              <option value="PRODUCTION">Production</option>
              <option value="STAGING">Staging</option>
              <option value="CUSTOM">Custom</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setAddMonitorOpen(false)}
            >
              Cancel
            </Button>
            <SubmitButton variant="primary" pendingLabel="Adding…">
              Add Monitor
            </SubmitButton>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
