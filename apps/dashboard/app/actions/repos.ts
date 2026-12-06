"use server";

import { revalidatePath } from "next/cache";
import { ApiError, createApiClient } from "@lerhem/api-client";
import { requireAdminSession } from "@/lib/session";

export interface RepoActionResult {
  ok: boolean;
  message?: string;
}

function extractError(err: unknown, fallback: string): string {
  if (err instanceof ApiError) return err.detail || fallback;
  if (err instanceof Error) return err.message || fallback;
  return fallback;
}

export async function syncTrackedReposAction(): Promise<RepoActionResult> {
  const { accessToken } = await requireAdminSession();
  try {
    const res = await createApiClient({ accessToken }).adminSyncTrackedRepos(
      false,
    );
    revalidatePath("/repos");
    revalidatePath("/overview");
    return {
      ok: true,
      message: `Synced ${res.synced_count} repositories from GitHub.`,
    };
  } catch (err) {
    return { ok: false, message: extractError(err, "Failed to sync repos.") };
  }
}

export async function scanTrackedRepoAction(
  repoId: string,
): Promise<RepoActionResult> {
  const { accessToken } = await requireAdminSession();
  try {
    const res = await createApiClient({ accessToken }).adminScanTrackedRepo(
      repoId,
    );
    revalidatePath("/repos");
    revalidatePath("/overview");
    return {
      ok: true,
      message: res.incomplete
        ? `Scanned ${res.full_name} (incomplete coverage): ${res.dependencies_found} packages, ${res.new_alerts} new alert(s), ${res.major_upgrades} major upgrade(s).`
        : `Scanned ${res.full_name}: ${res.dependencies_found} packages, ${res.new_alerts} new alert(s), ${res.major_upgrades} major upgrade(s).`,
    };
  } catch (err) {
    return {
      ok: false,
      message: extractError(err, "Repository scan failed."),
    };
  }
}

export async function scanAllTrackedReposAction(): Promise<RepoActionResult> {
  const { accessToken } = await requireAdminSession();
  try {
    const res = await createApiClient({ accessToken }).adminScanAllTrackedRepos();
    revalidatePath("/repos");
    revalidatePath("/overview");
    return {
      ok: true,
      message: res.queued
        ? "Background scan queued for all monitored repositories. Refresh shortly for updated results."
        : `Scanned ${res.scanned_count} repos (${res.incomplete_count ?? 0} incomplete, ${res.failed_count} failed, ${res.total_new_alerts} new alerts).`,
    };
  } catch (err) {
    return {
      ok: false,
      message: extractError(err, "Bulk repository scan failed."),
    };
  }
}

export async function toggleRepoMonitoringAction(
  repoId: string,
  enabled: boolean,
): Promise<RepoActionResult> {
  const { accessToken } = await requireAdminSession();
  try {
    await createApiClient({ accessToken }).adminUpdateTrackedRepo(repoId, {
      is_monitored: enabled,
      auto_scan_enabled: enabled,
    });
    revalidatePath("/repos");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      message: extractError(err, "Failed to update repository monitoring."),
    };
  }
}

export async function updateSecurityAlertStatusAction(
  alertId: string,
  status: string,
  snoozeDays?: number,
): Promise<RepoActionResult> {
  const { accessToken } = await requireAdminSession();
  try {
    await createApiClient({ accessToken }).adminUpdateSecurityAlert(alertId, {
      status,
      snooze_days: snoozeDays ?? null,
    });
    revalidatePath("/repos");
    revalidatePath("/overview");
    return { ok: true, message: `Alert marked ${status.toLowerCase()}.` };
  } catch (err) {
    return {
      ok: false,
      message: extractError(err, "Failed to update alert status."),
    };
  }
}

export async function syncUptimeMonitorsAction(): Promise<RepoActionResult> {
  const { accessToken } = await requireAdminSession();
  try {
    const res = await createApiClient({ accessToken }).adminSyncUptimeMonitors();
    revalidatePath("/repos");
    revalidatePath("/overview");
    return {
      ok: true,
      message: `Synchronized ${res.length} endpoint monitor(s).`,
    };
  } catch (err) {
    return {
      ok: false,
      message: extractError(err, "Failed to sync uptime monitors."),
    };
  }
}

export async function checkUptimeMonitorAction(
  monitorId: string,
): Promise<RepoActionResult> {
  const { accessToken } = await requireAdminSession();
  try {
    const res = await createApiClient({ accessToken }).adminCheckUptimeMonitor(
      monitorId,
    );
    revalidatePath("/repos");
    return {
      ok: true,
      message: res.is_up
        ? `${res.label} is UP (${res.last_status_code}, ${res.last_latency_ms}ms).`
        : `${res.label} is DOWN (${res.last_error || "unreachable"}).`,
    };
  } catch (err) {
    return {
      ok: false,
      message: extractError(err, "Failed to check endpoint."),
    };
  }
}

export async function createUptimeMonitorAction(
  _prevState: RepoActionResult,
  formData: FormData,
): Promise<RepoActionResult> {
  const { accessToken } = await requireAdminSession();
  const label = String(formData.get("label") ?? "").trim();
  const url = String(formData.get("url") ?? "").trim();
  const environment = String(formData.get("environment") ?? "CUSTOM").trim();

  if (label.length < 2 || !url) {
    return { ok: false, message: "Label and valid URL are required." };
  }
  try {
    await createApiClient({ accessToken }).adminCreateUptimeMonitor({
      label,
      url,
      environment,
    });
    revalidatePath("/repos");
    return { ok: true, message: `Added monitor for ${label}.` };
  } catch (err) {
    return {
      ok: false,
      message: extractError(err, "Failed to create uptime monitor."),
    };
  }
}

export async function deleteUptimeMonitorAction(
  monitorId: string,
): Promise<RepoActionResult> {
  const { accessToken } = await requireAdminSession();
  try {
    await createApiClient({ accessToken }).adminDeleteUptimeMonitor(monitorId);
    revalidatePath("/repos");
    return { ok: true, message: "Uptime monitor deleted." };
  } catch (err) {
    return {
      ok: false,
      message: extractError(err, "Failed to delete uptime monitor."),
    };
  }
}
