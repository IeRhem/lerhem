"use client";

import { useEffect, useMemo, useState } from "react";
import {
  IconAlertTriangle,
  IconExternalLink,
  IconPackage,
  IconShieldCheck,
} from "@tabler/icons-react";
import type { TrackedRepositoryDetailOut } from "@lerhem/api-client";
import { ModalDialog } from "@lerhem/ui";
import { StatusBadge, type StatusTone } from "@/components/StatusBadge";

function updateTone(updateType: string): StatusTone {
  switch (updateType) {
    case "MAJOR":
      return "destructive";
    case "MINOR":
      return "secondary";
    case "PATCH":
      return "primary";
    default:
      return "neutral";
  }
}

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

export default function RepoDetailModal({
  repoId,
  repoName,
  onClose,
}: {
  repoId: string | null;
  repoName: string;
  onClose: () => void;
}) {
  const [state, setState] = useState<{
    repoId: string | null;
    detail: TrackedRepositoryDetailOut | null;
    error: string;
  }>({ repoId: null, detail: null, error: "" });
  const [filter, setFilter] = useState<"ALL" | "VULNERABLE" | "OUTDATED">("ALL");

  useEffect(() => {
    if (!repoId) return;
    let cancelled = false;
    fetch(`/api/repos/${repoId}`)
      .then(async (res) => {
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as {
            detail?: string;
          };
          throw new Error(body.detail || `Failed to load (${res.status})`);
        }
        return (await res.json()) as TrackedRepositoryDetailOut;
      })
      .then((data) => {
        if (!cancelled) {
          setState({ repoId, detail: data, error: "" });
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setState({
            repoId,
            detail: null,
            error:
              err instanceof Error ? err.message : "Unable to load repository.",
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [repoId]);

  const loading = Boolean(repoId) && state.repoId !== repoId;
  const detail = state.repoId === repoId ? state.detail : null;
  const error = state.repoId === repoId ? state.error : "";

  const filteredDeps = useMemo(() => {
    if (!detail) return [];
    return detail.dependencies.filter((dep) => {
      if (filter === "VULNERABLE") return dep.is_vulnerable;
      if (filter === "OUTDATED") {
        return (
          dep.update_type === "MAJOR" ||
          dep.update_type === "MINOR" ||
          dep.update_type === "PATCH"
        );
      }
      return true;
    });
  }, [detail, filter]);

  return (
    <ModalDialog
      open={Boolean(repoId)}
      onClose={onClose}
      title={repoName || "Repository Dependencies"}
      description="Parsed manifests, version status, and active security advisories."
    >
      {loading ? (
        <div
          role="status"
          aria-busy="true"
          className="space-y-3 py-6 text-sm text-muted-foreground"
        >
          <div className="h-12 animate-pulse rounded-xl bg-muted" />
          <div className="h-24 animate-pulse rounded-xl bg-muted" />
        </div>
      ) : error ? (
        <div
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive"
        >
          {error}
        </div>
      ) : detail ? (
        <div className="space-y-5">
          {detail.alerts.length > 0 && (
            <div className="space-y-2">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                <IconAlertTriangle
                  size={16}
                  stroke={1.75}
                  className="text-destructive"
                  aria-hidden="true"
                />
                <span>Advisories ({detail.alerts.length})</span>
              </h3>
              <ul className="space-y-2">
                {detail.alerts.map((alert) => (
                  <li
                    key={alert.id}
                    className="rounded-xl border border-border bg-muted/20 p-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-foreground">
                        {alert.package_name} · {alert.advisory_id}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <StatusBadge tone={severityTone(alert.severity)}>
                          {alert.severity}
                        </StatusBadge>
                        <StatusBadge tone="neutral">{alert.status}</StatusBadge>
                      </div>
                    </div>
                    <p className="mt-1 text-muted-foreground">{alert.title}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                      {alert.fixed_version && (
                        <span>
                          Fix:{" "}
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
                          <span>Advisory</span>
                          <IconExternalLink size={11} aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                <IconPackage size={16} stroke={1.75} aria-hidden="true" />
                <span>Packages ({filteredDeps.length})</span>
              </h3>
              <div className="flex items-center gap-1 rounded-lg border border-border bg-muted/30 p-0.5 text-xs">
                {(["ALL", "VULNERABLE", "OUTDATED"] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setFilter(tab)}
                    className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                      filter === tab
                        ? "bg-foreground text-background"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {tab === "ALL"
                      ? "All"
                      : tab === "VULNERABLE"
                        ? "Vulnerable"
                        : "Outdated"}
                  </button>
                ))}
              </div>
            </div>

            {filteredDeps.length === 0 ? (
              <div className="flex items-center gap-2 rounded-xl border border-dashed border-border p-4 text-xs text-muted-foreground">
                <IconShieldCheck size={16} aria-hidden="true" />
                <span>
                  {detail.dependencies.length === 0
                    ? "No manifests scanned yet. Run a scan to inventory packages."
                    : "No packages match this filter."}
                </span>
              </div>
            ) : (
              <div className="max-h-80 overflow-y-auto rounded-xl border border-border">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 border-b border-border bg-muted/60 text-muted-foreground backdrop-blur-sm">
                    <tr>
                      <th className="px-3 py-2 font-medium">Package</th>
                      <th className="px-3 py-2 font-medium">Current</th>
                      <th className="px-3 py-2 font-medium">Latest</th>
                      <th className="px-3 py-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {filteredDeps.map((dep) => (
                      <tr key={dep.id} className="hover:bg-muted/20">
                        <td className="px-3 py-2">
                          <p className="font-mono font-medium text-foreground">
                            {dep.name}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {dep.ecosystem} · {dep.manifest_path}
                            {dep.is_dev ? " · dev" : ""}
                          </p>
                        </td>
                        <td className="px-3 py-2 font-mono text-muted-foreground tabular-nums">
                          {dep.current_version || "—"}
                        </td>
                        <td className="px-3 py-2 font-mono text-foreground tabular-nums">
                          {dep.latest_version || "—"}
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex flex-wrap items-center gap-1">
                            {dep.is_vulnerable && (
                              <StatusBadge
                                tone={severityTone(dep.highest_severity)}
                              >
                                {dep.highest_severity}
                              </StatusBadge>
                            )}
                            {dep.update_type !== "NONE" &&
                              dep.update_type !== "UNKNOWN" && (
                                <StatusBadge tone={updateTone(dep.update_type)}>
                                  {dep.update_type}
                                </StatusBadge>
                              )}
                            {!dep.is_vulnerable &&
                              dep.update_type === "NONE" && (
                                <StatusBadge tone="neutral">Current</StatusBadge>
                              )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </ModalDialog>
  );
}
