"use client";

import { useSyncExternalStore } from "react";
import { cn } from "./utils";

export type ThemePreference = "system" | "light" | "dark";

export const THEME_STORAGE_KEY = "color-scheme";
const THEME_CHANGE_EVENT = "lerhem-theme-change";

/**
 * Synchronous inline script placed right after `<meta name="color-scheme">` to
 * prevent flashes of the wrong theme before React hydrates.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var k="color-scheme";var v=localStorage.getItem(k);var s=(v==="light"||v==="dark")?v:null;var m=document.querySelector('meta[name="color-scheme"]');if(m){m.content=s||"light dark";}var d=s==="dark"||(!s&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d);document.documentElement.dataset.theme=s||"system";}catch(_){}})();`;

function readStoredPreference(): "light" | "dark" | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    return raw === "light" || raw === "dark" ? raw : null;
  } catch {
    return null;
  }
}

function readSystemDark(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function applyPreferenceToDocument(preference: "light" | "dark" | null) {
  if (typeof document === "undefined") return;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (meta) {
    meta.content = preference ?? "light dark";
  }
  const isDark = preference === "dark" || (preference === null && readSystemDark());
  document.documentElement.classList.toggle("dark", isDark);
  document.documentElement.dataset.theme = preference ?? "system";
}

function writePreference(preference: "light" | "dark" | null) {
  if (typeof window === "undefined") return;
  try {
    if (preference === null) {
      window.localStorage.removeItem(THEME_STORAGE_KEY);
    } else {
      window.localStorage.setItem(THEME_STORAGE_KEY, preference);
    }
  } catch {
    // Ignore storage quota / private mode restrictions; still apply visually
  }
  applyPreferenceToDocument(preference);
  window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
}

function subscribeTheme(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const media =
    typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-color-scheme: dark)")
      : null;

  const handleMediaChange = () => {
    // Only re-apply DOM classes when following system; never erase an explicit override
    if (readStoredPreference() === null) {
      applyPreferenceToDocument(null);
    }
    onStoreChange();
  };

  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === THEME_STORAGE_KEY) {
      applyPreferenceToDocument(readStoredPreference());
      onStoreChange();
    }
  };

  window.addEventListener(THEME_CHANGE_EVENT, onStoreChange);
  window.addEventListener("storage", handleStorage);
  media?.addEventListener("change", handleMediaChange);

  return () => {
    window.removeEventListener(THEME_CHANGE_EVENT, onStoreChange);
    window.removeEventListener("storage", handleStorage);
    media?.removeEventListener("change", handleMediaChange);
  };
}

function getThemeSnapshot(): string {
  const stored = readStoredPreference() ?? "system";
  const systemDark = readSystemDark() ? "1" : "0";
  return `${stored}:${systemDark}`;
}

function getServerSnapshot(): string {
  return "system:0";
}

function SunIcon({ size = 16 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.85}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2" />
      <path d="M12 20v2" />
      <path d="m4.93 4.93 1.41 1.41" />
      <path d="m17.66 17.66 1.41 1.41" />
      <path d="M2 12h2" />
      <path d="M20 12h2" />
      <path d="m6.34 17.66-1.41 1.41" />
      <path d="m19.07 4.93-1.41 1.41" />
    </svg>
  );
}

function MoonIcon({ size = 16 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.85}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    </svg>
  );
}

function MonitorIcon({ size = 15 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.85}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect width="20" height="14" x="2" y="3" rx="2" />
      <path d="M8 21h8" />
      <path d="M12 17v4" />
    </svg>
  );
}

export interface ThemeToggleProps {
  variant?: "compact" | "compact-label" | "segmented";
  className?: string;
}

export function ThemeToggle({
  variant = "compact",
  className,
}: ThemeToggleProps) {
  const snapshot = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerSnapshot,
  );
  const [storedPart, systemBit] = snapshot.split(":");
  const preference: ThemePreference =
    storedPart === "light" || storedPart === "dark" ? storedPart : "system";
  const systemDark = systemBit === "1";
  const renderedDark =
    preference === "dark" || (preference === "system" && systemDark);

  function handleCompactToggle() {
    const target: "light" | "dark" = renderedDark ? "light" : "dark";
    const matchesSystem = (target === "dark") === systemDark;
    writePreference(matchesSystem ? null : target);
  }

  if (variant === "segmented") {
    const systemStateLabel = systemDark ? "Dark" : "Light";
    const options: Array<{
      id: ThemePreference;
      label: string;
      icon: React.ReactNode;
    }> = [
      {
        id: "system",
        label: `System (${systemStateLabel})`,
        icon: <MonitorIcon size={15} />,
      },
      { id: "light", label: "Light", icon: <SunIcon size={15} /> },
      { id: "dark", label: "Dark", icon: <MoonIcon size={15} /> },
    ];

    return (
      <div
        role="group"
        aria-label="Color theme"
        className={cn(
          "inline-flex flex-wrap items-center gap-1 rounded-xl border border-border bg-muted/40 p-1",
          className,
        )}
      >
        {options.map((opt) => {
          const active = preference === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              aria-pressed={active}
              onClick={() => writePreference(opt.id === "system" ? null : opt.id)}
              className={cn(
                "inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                active
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {opt.icon}
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  const nextLabel = renderedDark
    ? "Switch to light theme"
    : "Switch to dark theme";

  if (variant === "compact-label") {
    return (
      <button
        type="button"
        onClick={handleCompactToggle}
        aria-pressed={renderedDark}
        aria-label={nextLabel}
        className={cn(
          "flex min-h-10 w-full items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
          className,
        )}
      >
        <span className="inline-flex items-center gap-2.5">
          {renderedDark ? <SunIcon size={16} /> : <MoonIcon size={16} />}
          <span>{renderedDark ? "Light theme" : "Dark theme"}</span>
        </span>
        <span className="font-mono text-[11px] text-muted-foreground">
          {preference === "system" ? "Auto" : renderedDark ? "Dark" : "Light"}
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleCompactToggle}
      aria-label={nextLabel}
      aria-pressed={renderedDark}
      title={nextLabel}
      className={cn(
        "inline-flex size-10 items-center justify-center rounded-xl border border-border/70 bg-card text-foreground shadow-xs transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        className,
      )}
    >
      {renderedDark ? <SunIcon size={18} /> : <MoonIcon size={18} />}
    </button>
  );
}
