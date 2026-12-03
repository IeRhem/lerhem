"use client";

const SESSION_KEY = "lerhem_anon_id";

function getPosthogKey(): string {
  return (process.env.NEXT_PUBLIC_POSTHOG_KEY ?? "").trim();
}

function getDistinctId(): string {
  try {
    const existing = window.sessionStorage.getItem(SESSION_KEY);
    if (existing) return existing;
    const generated =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `anon_${Math.random().toString(36).slice(2, 12)}`;
    window.sessionStorage.setItem(SESSION_KEY, generated);
    return generated;
  } catch {
    return "anonymous";
  }
}

export function captureEvent(
  event: string,
  properties: Record<string, string | number | boolean | null> = {},
): void {
  if (typeof window === "undefined") return;
  const apiKey = getPosthogKey();
  if (!apiKey) return;
  if (window.navigator?.doNotTrack === "1") return;

  const payload = JSON.stringify({
    api_key: apiKey,
    event,
    distinct_id: getDistinctId(),
    properties: {
      $current_url: window.location.href,
      $pathname: window.location.pathname,
      ...properties,
    },
  });

  try {
    if (typeof window.navigator?.sendBeacon === "function") {
      const blob = new Blob([payload], { type: "application/json" });
      if (window.navigator.sendBeacon("/ingest/capture/", blob)) {
        return;
      }
    }
    void window.fetch("/ingest/capture/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
      keepalive: true,
    });
  } catch {
    // Analytics must never interrupt user navigation or form flows
  }
}
