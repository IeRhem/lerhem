"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { getDefaultApiBaseUrl } from "@lerhem/api-client";
import { captureEvent } from "@/lib/analytics";

export default function AnalyticsTracker() {
  const pathname = usePathname();

  useEffect(() => {
    captureEvent("$pageview");
    if (!pathname || window.navigator.doNotTrack === "1") return;
    const apiBase = getDefaultApiBaseUrl();
    void fetch(`${apiBase}/api/v1/analytics/pageview`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        path: pathname,
        referrer: typeof document !== "undefined" ? document.referrer || "" : "",
      }),
      keepalive: true,
    }).catch(() => {
      // First-party analytics must never disrupt browsing
    });
  }, [pathname]);

  useEffect(() => {
    function handleClick(event: MouseEvent) {
      const target = event.target as Element | null;
      const tagged = target?.closest<HTMLElement>("[data-analytics-event]");
      if (!tagged) return;
      const eventName = tagged.dataset.analyticsEvent?.trim();
      if (!eventName) return;
      captureEvent(eventName, {
        label: tagged.textContent?.trim().slice(0, 80) || null,
      });
    }

    document.addEventListener("click", handleClick, { passive: true });
    return () => document.removeEventListener("click", handleClick);
  }, []);

  return null;
}
