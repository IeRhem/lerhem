"use client";

import {
  IconArticle,
  IconBrandGithub,
  IconBriefcase,
  IconChartBar,
  IconChecklist,
  IconChevronRight,
  IconExternalLink,
  IconInbox,
  IconLayoutDashboard,
  IconLayoutSidebarLeftCollapse,
  IconLayoutSidebarLeftExpand,
  IconMenu2,
  IconReceipt,
  IconSearch,
  IconUserCog,
  IconX,
} from "@tabler/icons-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { BrandLogo, ThemeToggle } from "@lerhem/ui";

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

const allNavItems = [
  ...navGroups[0].items,
  ...navGroups[1].items,
  { href: "/account", label: "Account & Security", icon: IconUserCog },
];

export interface DashboardSidebarProps {
  children: ReactNode;
  notificationsSlot?: ReactNode;
  userFooterSlot?: ReactNode;
}

export default function DashboardSidebar({
  children,
  notificationsSlot,
  userFooterSlot,
}: DashboardSidebarProps) {
  const pathname = usePathname();
  const drawerId = useId();
  const sidebarId = useId();
  const searchId = useId();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const mobileToggleRef = useRef<HTMLButtonElement>(null);
  const mobileDrawerRef = useRef<HTMLElement>(null);
  const focusSearchOnOpenRef = useRef(false);

  const [mobileOpen, setMobileOpen] = useState(false);
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);

  const closeMobileDrawer = (restoreFocus = false) => {
    setMobileOpen(false);
    if (restoreFocus) {
      requestAnimationFrame(() => mobileToggleRef.current?.focus());
    }
  };

  const activeItem =
    allNavItems.find(
      (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
    ) ?? allNavItems[0];

  // Cmd/Ctrl+K focuses search; Cmd/Ctrl+B toggles desktop inset sidebar; Escape closes mobile drawer
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        const isDesktop = window.matchMedia("(min-width: 1024px)").matches;
        if (isDesktop) {
          setDesktopCollapsed(false);
          requestAnimationFrame(() => searchInputRef.current?.focus());
        } else {
          focusSearchOnOpenRef.current = true;
          setMobileOpen(true);
          requestAnimationFrame(() => searchInputRef.current?.focus());
        }
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "b") {
        event.preventDefault();
        setDesktopCollapsed((prev) => !prev);
      }
      if (event.key === "Escape" && mobileOpen) {
        closeMobileDrawer(true);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  // Close mobile drawer when viewport enters desktop lg layout
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        setMobileOpen(false);
      }
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Lock body scroll and contain keyboard focus inside mobile drawer while open
  useEffect(() => {
    if (!mobileOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const drawer = mobileDrawerRef.current;
    const getFocusable = () => {
      if (!drawer) return [] as HTMLElement[];
      return Array.from(
        drawer.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      );
    };

    const rafId = requestAnimationFrame(() => {
      if (focusSearchOnOpenRef.current && searchInputRef.current) {
        focusSearchOnOpenRef.current = false;
        searchInputRef.current.focus();
      } else {
        const focusables = getFocusable();
        focusables[0]?.focus();
      }
    });

    const onTabKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const focusables = getFocusable();
      if (focusables.length === 0) return;
      const first = focusables[0]!;
      const last = focusables[focusables.length - 1]!;
      const active = document.activeElement as HTMLElement | null;
      if (event.shiftKey) {
        if (!active || active === first || !drawer?.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (!active || active === last || !drawer?.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onTabKeyDown);
    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener("keydown", onTabKeyDown);
      document.body.style.overflow = prev;
    };
  }, [mobileOpen]);

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between gap-4 overflow-y-auto px-3 py-4">
      <div className="space-y-4">
        {/* Brand Header */}
        <div className="flex items-center justify-between gap-2 px-1.5">
          <Link
            href="/overview"
            aria-label="leRhem overview"
            onClick={() => setMobileOpen(false)}
            className="inline-flex items-center gap-2 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
          >
            <BrandLogo size="sm" />
          </Link>

          <button
            type="button"
            onClick={() => closeMobileDrawer(true)}
            aria-label="Close navigation menu"
            className="flex size-8 items-center justify-center rounded-lg border border-border/70 bg-card text-foreground transition-colors hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring lg:hidden"
          >
            <IconX size={16} stroke={1.75} aria-hidden="true" />
          </button>
        </div>

        {/* Workspace Search */}
        <search aria-label="Workspace search" className="px-0.5">
          <form
            action="/projects"
            method="GET"
            onSubmit={() => setMobileOpen(false)}
            className="flex h-9 items-center gap-2 rounded-lg border border-border/70 bg-background/80 px-2.5 shadow-2xs focus-within:bg-background focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring"
          >
            <IconSearch
              size={14}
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
            <kbd className="hidden rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground sm:inline-block">
              ⌘K
            </kbd>
          </form>
        </search>

        {/* Grouped Navigation */}
        <nav aria-label="Primary" className="space-y-4">
          {navGroups.map((group) => (
            <div key={group.label} className="space-y-1">
              <p className="px-2.5 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                {group.label}
              </p>
              <ul className="space-y-0.5 list-none">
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
                        className={`flex min-h-9 w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                          isActive
                            ? "bg-card font-semibold text-foreground shadow-xs ring-1 ring-border/70"
                            : "font-medium text-muted-foreground hover:bg-background/70 hover:text-foreground"
                        }`}
                      >
                        <Icon
                          size={16}
                          stroke={isActive ? 2 : 1.75}
                          className={
                            isActive ? "text-secondary" : "text-muted-foreground"
                          }
                          aria-hidden="true"
                        />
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

      {/* Bottom Secondary Links + User Footer */}
      <div className="space-y-2.5 pt-2">
        <div className="space-y-0.5 border-t border-border/70 pt-2.5">
          <Link
            href="/portal"
            onClick={() => setMobileOpen(false)}
            className="flex min-h-8 items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-background/70 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <span>Client Portal</span>
            <IconExternalLink size={13} stroke={1.75} aria-hidden="true" />
          </Link>
        </div>

        <div
          onClick={(event) => {
            if ((event.target as HTMLElement | null)?.closest("a")) {
              setMobileOpen(false);
            }
          }}
        >
          {userFooterSlot}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh bg-muted/65 text-foreground lg:flex">
      <a href="#main-content" className="skip-link visually-hidden">
        Skip to main content
      </a>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="print-hidden fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Close navigation backdrop"
            onClick={() => closeMobileDrawer(true)}
            className="fixed inset-0 bg-foreground/30 backdrop-blur-xs"
          />
          <aside
            ref={mobileDrawerRef}
            id={drawerId}
            role="dialog"
            aria-modal="true"
            aria-label="Dashboard navigation"
            className="relative z-10 flex h-dvh w-72 max-w-[85vw] flex-col border-e border-border bg-muted shadow-xl"
          >
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Desktop Inset Sidebar (sits flush on muted shell backdrop) */}
      {!mobileOpen && (
        <aside
          id={sidebarId}
          aria-label="Dashboard navigation"
          aria-hidden={desktopCollapsed || undefined}
          inert={desktopCollapsed || undefined}
          className={`print-hidden sticky top-0 hidden h-dvh shrink-0 overflow-hidden transition-[width,opacity] duration-200 ease-out motion-reduce:transition-none lg:block ${
            desktopCollapsed ? "w-0 opacity-0 pointer-events-none" : "w-64 opacity-100"
          }`}
        >
          <div className="h-full w-64">{sidebarContent}</div>
        </aside>
      )}

      {/* Inset Elevated Main Surface */}
      <div className="flex min-h-dvh min-w-0 flex-1 flex-col bg-background lg:my-2.5 lg:me-2.5 lg:min-h-[calc(100dvh-1.25rem)] lg:rounded-2xl lg:border lg:border-border/80 lg:shadow-xs">
        {/* Compact Inset Top Header */}
        <header className="print-hidden sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border/70 bg-background/90 px-4 backdrop-blur-md lg:rounded-t-2xl lg:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            {/* Mobile Drawer Trigger */}
            <button
              ref={mobileToggleRef}
              type="button"
              aria-label="Open navigation menu"
              aria-controls={drawerId}
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen(true)}
              className="flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring lg:hidden"
            >
              <IconMenu2 size={18} stroke={1.75} aria-hidden="true" />
            </button>

            {/* Desktop Sidebar Collapse Toggle */}
            <button
              type="button"
              aria-label={
                desktopCollapsed ? "Expand sidebar (⌘B)" : "Collapse sidebar (⌘B)"
              }
              aria-controls={sidebarId}
              aria-expanded={!desktopCollapsed}
              title={desktopCollapsed ? "Expand sidebar (⌘B)" : "Collapse sidebar (⌘B)"}
              onClick={() => setDesktopCollapsed((prev) => !prev)}
              className="hidden size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring lg:flex"
            >
              {desktopCollapsed ? (
                <IconLayoutSidebarLeftExpand
                  size={18}
                  stroke={1.75}
                  aria-hidden="true"
                />
              ) : (
                <IconLayoutSidebarLeftCollapse
                  size={18}
                  stroke={1.75}
                  aria-hidden="true"
                />
              )}
            </button>

            <span
              aria-hidden="true"
              className="h-4 w-px bg-border"
            />

            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm">
              <Link
                href="/overview"
                className="hidden text-muted-foreground transition-colors hover:text-foreground sm:inline"
              >
                Admin OS
              </Link>
              <IconChevronRight
                size={14}
                stroke={1.75}
                className="hidden shrink-0 text-muted-foreground/70 sm:inline"
                aria-hidden="true"
              />
              <span className="truncate font-medium text-foreground">
                {activeItem.label}
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle variant="compact" />
            {notificationsSlot}
          </div>
        </header>

        {/* Scrollable Page Content */}
        <div className="min-w-0 flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          <main
            id="main-content"
            tabIndex={-1}
            className="mx-auto w-full max-w-[82rem] min-w-0 outline-none"
          >
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
