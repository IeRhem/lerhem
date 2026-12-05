"use client";

import {
  IconArticle,
  IconBell,
  IconBrandGithub,
  IconBriefcase,
  IconChartBar,
  IconChecklist,
  IconExternalLink,
  IconInbox,
  IconLayoutDashboard,
  IconLogout,
  IconMenu2,
  IconReceipt,
  IconSearch,
  IconUserCog,
  IconX,
} from "@tabler/icons-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { BrandLogo, ThemeToggle } from "@lerhem/ui";
import { logoutAction } from "@/app/actions/auth";

const navGroups = [
  {
    label: "Workspace",
    items: [
      { href: "/overview", label: "Overview", icon: IconLayoutDashboard },
      { href: "/inquiries", label: "Inquiries", icon: IconInbox },
      { href: "/projects", label: "Projects", icon: IconBriefcase },
      { href: "/tasks", label: "Tasks", icon: IconChecklist },
    ],
  },
  {
    label: "Operations",
    items: [
      { href: "/billing", label: "Billing", icon: IconReceipt },
      { href: "/repos", label: "Repos", icon: IconBrandGithub },
      { href: "/analytics", label: "Analytics", icon: IconChartBar },
      { href: "/content", label: "Content", icon: IconArticle },
    ],
  },
] as const;

export interface DashboardSidebarProps {
  userInitials?: string;
  userName?: string;
  userEmail?: string;
  unreadCount?: number;
}

export default function DashboardSidebar({
  userInitials = "LR",
  userName = "leRhem Admin",
  userEmail,
  unreadCount = 0,
}: DashboardSidebarProps) {
  const pathname = usePathname();
  const drawerId = useId();
  const searchId = useId();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const mobileToggleRef = useRef<HTMLButtonElement>(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Cmd/Ctrl + K focuses workspace search; Escape closes mobile drawer
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
      if (event.key === "Escape" && mobileOpen) {
        setMobileOpen(false);
        mobileToggleRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  // Lock body scroll while mobile drawer is open
  useEffect(() => {
    if (!mobileOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileOpen]);

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between gap-4 overflow-y-auto p-4">
      <div className="space-y-5">
        {/* Brand + Notifications */}
        <div className="flex items-center justify-between gap-2 px-1">
          <Link
            href="/overview"
            aria-label="leRhem overview"
            onClick={() => setMobileOpen(false)}
            className="inline-flex items-center gap-2 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
          >
            <BrandLogo size="sm" />
          </Link>

          <div className="flex items-center gap-1.5">
            <Link
              href="/overview#notifications-heading"
              onClick={() => setMobileOpen(false)}
              aria-label={
                unreadCount > 0
                  ? `Notifications (${unreadCount} unread)`
                  : "Notifications"
              }
              className="relative flex size-9 items-center justify-center rounded-lg border border-border/70 bg-background text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <IconBell size={16} stroke={1.75} aria-hidden="true" />
              {unreadCount > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 end-1.5 size-2 rounded-xs bg-primary ring-2 ring-background"
                />
              )}
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="flex size-9 items-center justify-center rounded-lg border border-border/70 bg-background text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring lg:hidden"
            >
              <IconX size={16} stroke={1.75} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Workspace Search */}
        <search aria-label="Workspace search">
          <form
            action="/projects"
            method="GET"
            onSubmit={() => setMobileOpen(false)}
            className="flex h-10 items-center gap-2 rounded-xl border border-border/70 bg-background px-3 shadow-xs focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring"
          >
            <IconSearch
              size={15}
              stroke={1.75}
              className="shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            <label htmlFor={searchId} className="visually-hidden">
              Search workspace
            </label>
            <input
              ref={searchInputRef}
              id={searchId}
              type="search"
              name="q"
              placeholder="Search projects…"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              className="min-w-0 flex-1 bg-transparent text-xs text-foreground placeholder:text-muted-foreground focus:outline-none"
            />
            <kbd className="hidden rounded-md bg-muted px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground sm:inline-block">
              ⌘K
            </kbd>
          </form>
        </search>

        {/* Grouped Navigation */}
        <nav aria-label="Primary" className="space-y-5">
          {navGroups.map((group) => (
            <div key={group.label} className="space-y-1.5">
              <p className="px-2.5 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                {group.label}
              </p>
              <ul className="space-y-1 list-none">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive =
                    pathname === item.href ||
                    pathname.startsWith(`${item.href}/`);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={isActive ? "page" : undefined}
                        onClick={() => setMobileOpen(false)}
                        className={`flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                          isActive
                            ? "bg-foreground font-semibold text-background shadow-xs"
                            : "font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                        }`}
                      >
                        <Icon size={17} stroke={1.75} aria-hidden="true" />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      {/* Bottom Utility + Account Section */}
      <div className="space-y-2 border-t border-border pt-3">
        <div className="space-y-0.5">
          <Link
            href="/portal"
            onClick={() => setMobileOpen(false)}
            className="flex min-h-9 items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <span>Client Portal</span>
            <IconExternalLink size={14} stroke={1.75} aria-hidden="true" />
          </Link>
          <Link
            href="/account"
            onClick={() => setMobileOpen(false)}
            aria-current={pathname === "/account" ? "page" : undefined}
            className={`flex min-h-9 items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
              pathname === "/account"
                ? "bg-muted font-semibold text-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            <IconUserCog size={15} stroke={1.75} aria-hidden="true" />
            <span>Account &amp; Security</span>
          </Link>
          <ThemeToggle variant="compact-label" />
        </div>

        <div className="flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-background p-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-primary/35 text-xs font-bold text-foreground">
              {userInitials}
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-foreground">
                {userName}
              </p>
              {userEmail && (
                <p className="truncate text-[11px] text-muted-foreground">
                  {userEmail}
                </p>
              )}
            </div>
          </div>

          <form action={logoutAction}>
            <button
              type="submit"
              aria-label="Sign out"
              title="Sign out"
              className="flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <IconLogout size={16} stroke={1.75} aria-hidden="true" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile / Tablet Sticky Top Bar */}
      <header className="print-hidden sticky top-0 z-40 flex h-16 items-center justify-between gap-3 border-b border-border/70 bg-background/90 px-4 backdrop-blur-md lg:hidden">
        <div className="flex items-center gap-2.5">
          <button
            ref={mobileToggleRef}
            type="button"
            aria-label="Open navigation menu"
            aria-controls={drawerId}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen(true)}
            className="flex size-10 items-center justify-center rounded-xl border border-border/70 bg-card text-foreground shadow-xs hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <IconMenu2 size={18} stroke={1.75} aria-hidden="true" />
          </button>
          <Link
            href="/overview"
            aria-label="leRhem overview"
            className="inline-flex items-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
          >
            <BrandLogo size="sm" />
          </Link>
        </div>

        <Link
          href="/overview#notifications-heading"
          aria-label={
            unreadCount > 0
              ? `Notifications (${unreadCount} unread)`
              : "Notifications"
          }
          className="relative flex size-10 items-center justify-center rounded-xl border border-border/70 bg-card text-foreground shadow-xs hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <IconBell size={18} stroke={1.75} aria-hidden="true" />
          {unreadCount > 0 && (
            <span
              aria-hidden="true"
              className="absolute top-2 end-2 size-2 rounded-xs bg-primary ring-2 ring-card"
            />
          )}
        </Link>
      </header>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="print-hidden fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            aria-label="Close navigation backdrop"
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 bg-foreground/30 backdrop-blur-xs"
          />
          <aside
            id={drawerId}
            aria-label="Dashboard navigation"
            className="relative z-10 flex h-dvh w-72 max-w-[85vw] flex-col border-e border-border bg-card shadow-xl"
          >
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Desktop Persistent Sidebar */}
      <aside
        aria-label="Dashboard navigation"
        className="print-hidden sticky top-0 hidden h-dvh w-64 shrink-0 border-e border-border bg-card lg:block"
      >
        {sidebarContent}
      </aside>
    </>
  );
}
