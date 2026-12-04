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
  IconSettings,
  IconUserCog,
} from "@tabler/icons-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { BrandLogo, ThemeToggle } from "@lerhem/ui";
import { logoutAction } from "@/app/actions/auth";

const navItems = [
  { href: "/overview", label: "Overview", icon: IconLayoutDashboard },
  { href: "/inquiries", label: "Inquiries", icon: IconInbox },
  { href: "/projects", label: "Projects", icon: IconBriefcase },
  { href: "/tasks", label: "Tasks", icon: IconChecklist },
  { href: "/billing", label: "Billing", icon: IconReceipt },
  { href: "/repos", label: "Repos", icon: IconBrandGithub },
  { href: "/analytics", label: "Analytics", icon: IconChartBar },
  { href: "/content", label: "Content", icon: IconArticle },
] as const;

export interface DashboardNavbarProps {
  userInitials?: string;
  userName?: string;
  userEmail?: string;
  unreadCount?: number;
}

export default function DashboardNavbar({
  userInitials = "LR",
  userName = "leRhem Admin",
  userEmail,
  unreadCount = 0,
}: DashboardNavbarProps) {
  const pathname = usePathname();
  const menuId = useId();
  const searchId = useId();

  const headerRef = useRef<HTMLElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const navListRef = useRef<HTMLUListElement>(null);
  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const accountBtnRef = useRef<HTMLButtonElement>(null);

  const [accountOpen, setAccountOpen] = useState(false);
  const [menuExpanded, setMenuExpanded] = useState(false);

  // Measure natural inline width via ResizeObserver (no hardcoded breakpoint)
  useEffect(() => {
    const header = headerRef.current;
    const inner = innerRef.current;
    const navList = navListRef.current;
    if (!header || !inner || !navList) return;

    let lastCollapsedWidth = 0;
    let rafId = 0;

    const syncAriaExpanded = () => {
      setMenuExpanded(
        navList.matches?.(":popover-open") ||
          navList.getAttribute("data-fallback-open") === "true",
      );
    };

    const syncLayout = () => {
      const wasWide = header.classList.contains("is-wide");
      const currentWidth = header.clientWidth;

      if (!wasWide && currentWidth <= lastCollapsedWidth) {
        return;
      }

      const wasPopoverOpen =
        navList.matches?.(":popover-open") ||
        navList.getAttribute("data-fallback-open") === "true";

      header.classList.add("is-measuring", "is-wide");
      navList.removeAttribute("popover");

      const fitsInline = inner.scrollWidth <= inner.clientWidth;

      if (fitsInline) {
        lastCollapsedWidth = 0;
        navList.removeAttribute("data-fallback-open");
      } else {
        header.classList.remove("is-wide");
        lastCollapsedWidth = currentWidth;
        navList.setAttribute("popover", "auto");
        if (wasPopoverOpen && typeof navList.showPopover === "function") {
          try {
            navList.showPopover();
          } catch {
            // Ignore if already open
          }
        }
      }
      syncAriaExpanded();

      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        header.classList.remove("is-measuring");
      });
    };

    syncLayout();

    const observer = new ResizeObserver(() => syncLayout());
    observer.observe(header);
    observer.observe(navList);

    // Lightweight fallback for browsers lacking native Popover API
    if (!Object.hasOwn(HTMLElement.prototype, "popover")) {
      const btn = menuBtnRef.current;
      const onToggleClick = () => {
        if (header.classList.contains("is-wide")) return;
        const open = navList.getAttribute("data-fallback-open") === "true";
        navList.setAttribute("data-fallback-open", String(!open));
        syncAriaExpanded();
      };
      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === "Escape") {
          navList.removeAttribute("data-fallback-open");
          syncAriaExpanded();
        }
      };
      const onPointerDown = (event: PointerEvent) => {
        const target = event.target as Node | null;
        if (target && !navList.contains(target) && !btn?.contains(target)) {
          navList.removeAttribute("data-fallback-open");
          syncAriaExpanded();
        }
      };
      btn?.addEventListener("click", onToggleClick);
      document.addEventListener("keydown", onKeyDown);
      document.addEventListener("pointerdown", onPointerDown);
      return () => {
        cancelAnimationFrame(rafId);
        observer.disconnect();
        btn?.removeEventListener("click", onToggleClick);
        document.removeEventListener("keydown", onKeyDown);
        document.removeEventListener("pointerdown", onPointerDown);
      };
    }

    const onPopoverToggle = (event: Event) => {
      const toggleEvent = event as ToggleEvent;
      setMenuExpanded(toggleEvent.newState === "open");
    };
    navList.addEventListener("toggle", onPopoverToggle);

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
      navList.removeEventListener("toggle", onPopoverToggle);
    };
  }, []);

  // Cmd/Ctrl + K shortcut for workspace search & outside click for account menu
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
      if (event.key === "Escape" && accountOpen) {
        setAccountOpen(false);
        accountBtnRef.current?.focus();
      }
    };

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (
        accountOpen &&
        target &&
        accountMenuRef.current &&
        !accountMenuRef.current.contains(target)
      ) {
        setAccountOpen(false);
      }
    };

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [accountOpen]);

  const popoverTriggerAttrs = {
    popovertarget: menuId,
    popovertargetaction: "toggle",
  } as Record<string, string>;

  const popoverListAttrs = {
    popover: "auto",
  } as Record<string, string>;

  return (
    <header
      ref={headerRef}
      className="dash-header is-wide fixed inset-x-0 top-0 z-40 border-b border-border/60 bg-background/85 backdrop-blur-md"
    >
      <div
        ref={innerRef}
        className="dash-header-inner mx-auto flex w-full max-w-[88rem] items-center justify-between gap-4 px-4 py-3 sm:px-8 sm:py-3.5"
      >
        {/* Left: Brand Lockup */}
        <Link
          href="/overview"
          aria-label="leRhem overview"
          className="inline-flex items-center gap-2.5 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        >
          <BrandLogo size="sm" />
        </Link>

        {/* Center: Navigation Landmark */}
        <nav aria-label="Primary" className="flex items-center">
          <button
            ref={menuBtnRef}
            type="button"
            aria-controls={menuId}
            aria-expanded={menuExpanded}
            className="dash-menu-button inline-flex min-h-11 items-center gap-2 rounded-xl border border-border/70 bg-card px-4 py-2 text-sm font-medium text-foreground shadow-xs hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            {...popoverTriggerAttrs}
          >
            <IconMenu2 size={18} stroke={1.75} aria-hidden="true" />
            <span>Menu</span>
          </button>

          <ul
            ref={navListRef}
            id={menuId}
            className="dash-nav-list list-none"
            {...popoverListAttrs}
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    onClick={() => {
                      const list = navListRef.current;
                      if (
                        list &&
                        !headerRef.current?.classList.contains("is-wide")
                      ) {
                        list.removeAttribute("data-fallback-open");
                        setMenuExpanded(false);
                        if (
                          list.matches?.(":popover-open") &&
                          typeof list.hidePopover === "function"
                        ) {
                          list.hidePopover();
                        }
                      }
                    }}
                    className={`relative inline-flex w-full items-center gap-2 rounded-lg px-3.5 py-2 text-sm transition-colors focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                      isActive
                        ? "bg-foreground font-semibold text-background shadow-xs"
                        : "font-medium text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                    }`}
                  >
                    <Icon size={16} stroke={1.75} aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Right: Search + Notification Bell + Account Menu */}
        <div className="flex items-center gap-2.5">
          <search aria-label="Workspace search" className="hidden md:block">
            <form
              action="/projects"
              method="GET"
              className="flex h-11 items-center gap-2.5 rounded-xl border border-border/70 bg-card px-3.5 shadow-xs focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring"
            >
              <IconSearch
                size={16}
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
                placeholder="Search workspace…"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                className="w-36 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none lg:w-44"
              />
              <kbd className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[11px] font-medium text-muted-foreground">
                ⌘K
              </kbd>
            </form>
          </search>

          <Link
            href="/overview#notifications-heading"
            aria-label={
              unreadCount > 0
                ? `Notifications (${unreadCount} unread)`
                : "Notifications"
            }
            className="relative flex size-11 items-center justify-center rounded-xl border border-border/70 bg-card text-foreground shadow-xs transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <IconBell size={18} stroke={1.75} aria-hidden="true" />
            {unreadCount > 0 && (
              <span
                aria-hidden="true"
                className="absolute top-2.5 end-2.5 size-2 rounded-xs bg-primary ring-2 ring-card"
              />
            )}
          </Link>

          <div ref={accountMenuRef} className="relative">
            <button
              ref={accountBtnRef}
              type="button"
              aria-label={`Account menu for ${userName}`}
              aria-expanded={accountOpen}
              onClick={() => setAccountOpen((prev) => !prev)}
              className="flex size-11 items-center justify-center rounded-xl border border-border/70 bg-primary/40 text-xs font-bold text-foreground shadow-xs transition-colors hover:bg-primary/55 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <span>{userInitials}</span>
            </button>

            {accountOpen && (
              <div className="absolute end-0 z-50 mt-2 w-60 rounded-xl border border-border bg-card p-1.5 shadow-lg">
                <div className="border-b border-border px-3 py-2.5">
                  <p className="truncate text-sm font-semibold text-foreground">
                    {userName}
                  </p>
                  {userEmail && (
                    <p className="truncate text-xs text-muted-foreground">
                      {userEmail}
                    </p>
                  )}
                </div>

                <div className="mt-1 space-y-0.5">
                  <Link
                    href="/account"
                    onClick={() => setAccountOpen(false)}
                    className="flex min-h-10 items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <IconUserCog size={16} stroke={1.75} aria-hidden="true" />
                    <span>Account Settings</span>
                  </Link>

                  <Link
                    href="/content?tab=contact"
                    onClick={() => setAccountOpen(false)}
                    className="flex min-h-10 items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <IconSettings size={16} stroke={1.75} aria-hidden="true" />
                    <span>Contact &amp; WhatsApp</span>
                  </Link>

                  <Link
                    href="/portal"
                    onClick={() => setAccountOpen(false)}
                    className="flex min-h-10 items-center justify-between rounded-lg px-3 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <span>Preview Client Portal</span>
                    <IconExternalLink
                      size={15}
                      stroke={1.75}
                      aria-hidden="true"
                    />
                  </Link>

                  <ThemeToggle variant="compact-label" />

                  <div className="my-1 border-t border-border" />

                  <form action={logoutAction}>
                    <button
                      type="submit"
                      className="flex min-h-10 w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-destructive transition-colors hover:bg-destructive/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      <IconLogout size={16} stroke={1.75} aria-hidden="true" />
                      <span>Sign out</span>
                    </button>
                  </form>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
