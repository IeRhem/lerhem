"use client";

import {
  useActionState,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import Link from "next/link";
import {
  IconArrowUpRight,
  IconBrandWhatsapp,
  IconBuilding,
  IconCheck,
  IconCircleCheck,
  IconClock,
  IconCopy,
  IconDotsVertical,
  IconEye,
  IconFilterOff,
  IconInbox,
  IconMail,
  IconProgress,
  IconSearch,
  IconSparkles,
  IconX,
} from "@tabler/icons-react";
import type { InquiryAdminOut } from "@lerhem/api-client";
import { Button, Input, ModalDialog, ResponsiveTable } from "@lerhem/ui";
import {
  convertInquiryAction,
  updateInquiryStatusAction,
  type ConvertInquiryActionResult,
} from "@/app/actions/admin";
import { StatusBadge } from "@/components/StatusBadge";
import SubmitButton from "@/components/SubmitButton";
import { formatStatusLabel, formatUtcDateTime } from "@/lib/formatters";

const statuses = [
  "NEW",
  "IN_REVIEW",
  "PROPOSAL_SENT",
  "CONVERTED",
  "ARCHIVED",
] as const;

type StatusFilter = "ALL" | (typeof statuses)[number];
const currencies = ["USD", "NGN", "EUR", "GBP", "USDC"] as const;
const initialConvertState: ConvertInquiryActionResult = { ok: false };

interface MenuState {
  inquiryId: string;
  x: number;
  y: number;
  anchorRect?: { top: number; bottom: number; left: number; right: number };
  mode: "pointer" | "button";
  triggerId?: string;
}

function ConvertInquiryForm({
  inquiry,
  onClose,
}: {
  inquiry: InquiryAdminOut;
  onClose: () => void;
}) {
  const defaultOrg = inquiry.company.trim() || inquiry.name.trim();
  const [orgName, setOrgName] = useState(defaultOrg);
  const [projectName, setProjectName] = useState(`${defaultOrg} Portal`);
  const [currency, setCurrency] = useState("USD");
  const [sendInvite, setSendInvite] = useState(true);
  const [copied, setCopied] = useState(false);

  const [state, action, pending] = useActionState(
    convertInquiryAction,
    initialConvertState,
  );

  async function copyInvite(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="inquiry_id" value={inquiry.id} />

      {state.message && (
        <div
          role={state.ok ? "status" : "alert"}
          aria-live="polite"
          className={`space-y-2 rounded-xl border p-3.5 text-sm ${
            state.ok
              ? "border-secondary/30 bg-secondary/10 text-foreground"
              : "border-destructive/30 bg-destructive/10 text-destructive"
          }`}
        >
          <p className="font-medium">{state.message}</p>
          {state.inviteUrl && (
            <div className="space-y-2">
              <p className="break-all font-mono text-xs text-secondary">
                {state.inviteUrl}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void copyInvite(state.inviteUrl!)}
              >
                {copied ? (
                  <>
                    <IconCheck size={14} stroke={2} aria-hidden="true" />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <IconCopy size={14} stroke={1.75} aria-hidden="true" />
                    <span>Copy Magic Link</span>
                  </>
                )}
              </Button>
            </div>
          )}
          {state.ok && (
            <div>
              <Link
                href="/projects"
                className="inline-flex items-center gap-1 text-xs font-semibold text-secondary hover:underline"
              >
                <span>Open Projects Manager</span>
                <IconArrowUpRight size={13} stroke={2} aria-hidden="true" />
              </Link>
            </div>
          )}
        </div>
      )}

      <Input
        name="organization_name"
        label="Client organization name"
        required
        value={orgName}
        onChange={(e) => setOrgName(e.currentTarget.value)}
      />

      <Input
        name="project_name"
        label="Initial project name"
        required
        value={projectName}
        onChange={(e) => setProjectName(e.currentTarget.value)}
      />

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-foreground">
          Billing currency
        </legend>
        <div className="flex flex-wrap gap-3">
          {currencies.map((cur) => (
            <label
              key={cur}
              className="inline-flex cursor-pointer items-center gap-1.5 text-sm"
            >
              <input
                type="radio"
                name="currency"
                value={cur}
                checked={currency === cur}
                onChange={() => setCurrency(cur)}
                className="size-4 accent-secondary"
              />
              <span>{cur}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-border bg-muted/30 p-3 text-sm">
        <input
          type="checkbox"
          name="send_invite"
          checked={sendInvite}
          onChange={(e) => setSendInvite(e.currentTarget.checked)}
          className="mt-0.5 size-4 accent-secondary"
        />
        <span>
          <strong className="block font-medium text-foreground">
            Generate &amp; email Client Portal Magic Link
          </strong>
          <span className="text-xs text-muted-foreground">
            Sends a 72-hour portal invitation to {inquiry.email}.
          </span>
        </span>
      </label>

      <div className="flex justify-end gap-3 pt-2">
        <Button type="button" variant="ghost" onClick={onClose}>
          Close
        </Button>
        <Button type="submit" variant="primary" disabled={pending || state.ok}>
          <IconSparkles size={15} stroke={1.75} aria-hidden="true" />
          <span>
            {pending
              ? "Converting…"
              : state.ok
                ? "Converted"
                : "Create Client & Project"}
          </span>
        </Button>
      </div>
    </form>
  );
}

function InquiryDetailContent({
  inquiry,
  onConvert,
  onClose,
}: {
  inquiry: InquiryAdminOut;
  onConvert: () => void;
  onClose: () => void;
}) {
  const statusSelectId = useId();
  const [copiedEmail, setCopiedEmail] = useState(false);

  async function handleCopyEmail() {
    try {
      await navigator.clipboard.writeText(inquiry.email);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 1800);
    } catch {
      setCopiedEmail(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={inquiry.status} />
          {inquiry.company && (
            <StatusBadge
              tone="outline"
              icon={<IconBuilding size={13} stroke={1.75} aria-hidden="true" />}
            >
              {inquiry.company}
            </StatusBadge>
          )}
        </div>
        <time
          dateTime={inquiry.created_at}
          className="text-xs text-muted-foreground tabular-nums"
        >
          Submitted {formatUtcDateTime(inquiry.created_at)}
        </time>
      </div>

      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-border bg-muted/20 p-3.5">
          <dt className="text-xs font-medium text-muted-foreground">Email</dt>
          <dd className="mt-1 flex items-center justify-between gap-2">
            <a
              href={`mailto:${inquiry.email}`}
              className="truncate text-sm font-medium text-secondary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {inquiry.email}
            </a>
            <button
              type="button"
              onClick={() => void handleCopyEmail()}
              aria-label="Copy lead email address"
              className="inline-flex shrink-0 items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-xs font-medium text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {copiedEmail ? (
                <>
                  <IconCheck size={12} stroke={2} aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <IconCopy size={12} stroke={1.75} aria-hidden="true" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </dd>
        </div>

        <div className="rounded-xl border border-border bg-muted/20 p-3.5">
          <dt className="text-xs font-medium text-muted-foreground">
            Phone / WhatsApp
          </dt>
          <dd className="mt-1 text-sm font-medium text-foreground">
            {inquiry.phone ? (
              <a
                href={`https://wa.me/${inquiry.phone.replace(/\D/g, "")}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-secondary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <IconBrandWhatsapp size={15} stroke={2} aria-hidden="true" />
                <span>{inquiry.phone}</span>
                <IconArrowUpRight size={13} stroke={2} aria-hidden="true" />
              </a>
            ) : (
              <span className="text-muted-foreground">Not provided</span>
            )}
          </dd>
        </div>

        <div className="rounded-xl border border-border bg-muted/20 p-3.5">
          <dt className="text-xs font-medium text-muted-foreground">
            Budget Range
          </dt>
          <dd className="mt-1 text-sm font-semibold text-foreground tabular-nums">
            {inquiry.budget_range || "Unspecified"}
          </dd>
        </div>

        <div className="rounded-xl border border-border bg-muted/20 p-3.5">
          <dt className="text-xs font-medium text-muted-foreground">
            Target Timeline
          </dt>
          <dd className="mt-1 text-sm font-semibold text-foreground">
            {inquiry.timeline || "Unspecified"}
          </dd>
        </div>
      </dl>

      <div className="space-y-1.5">
        <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
          Full Project Brief
        </p>
        <div className="max-h-72 overflow-y-auto rounded-xl border border-border bg-muted/20 p-4 text-sm leading-relaxed whitespace-pre-wrap break-words text-foreground">
          {inquiry.project_summary}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <form
          action={updateInquiryStatusAction}
          className="flex flex-wrap items-center gap-2"
        >
          <input type="hidden" name="inquiry_id" value={inquiry.id} />
          <label htmlFor={statusSelectId} className="visually-hidden">
            Pipeline status for {inquiry.name}
          </label>
          <select
            id={statusSelectId}
            name="status"
            defaultValue={inquiry.status}
            className="min-h-9 rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs font-medium text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {statuses.map((st) => (
              <option key={st} value={st}>
                {formatStatusLabel(st)}
              </option>
            ))}
          </select>
          <SubmitButton variant="outline" size="sm" pendingLabel="Saving…">
            <IconCheck size={14} stroke={2} aria-hidden="true" />
            <span>Update status</span>
          </SubmitButton>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          {inquiry.status !== "CONVERTED" && (
            <Button type="button" variant="secondary" size="sm" onClick={onConvert}>
              <IconSparkles size={14} stroke={1.75} aria-hidden="true" />
              <span>Convert to Client</span>
            </Button>
          )}
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function InquiriesClient({
  inquiries,
  initialSelectedId,
}: {
  inquiries: InquiryAdminOut[];
  initialSelectedId?: string;
}) {
  const searchId = useId();
  const menuId = useId();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [query, setQuery] = useState("");
  const [convertTarget, setConvertTarget] = useState<InquiryAdminOut | null>(
    null,
  );
  const [detailInquiryId, setDetailInquiryId] = useState<string | null>(() => {
    if (
      initialSelectedId &&
      inquiries.some((item) => item.id === initialSelectedId)
    ) {
      return initialSelectedId;
    }
    return null;
  });
  const [menuState, setMenuState] = useState<MenuState | null>(null);
  const [statusPending, startStatusTransition] = useTransition();
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const menuRef = useRef<HTMLDivElement>(null);

  const detailInquiry = useMemo(
    () =>
      detailInquiryId
        ? (inquiries.find((item) => item.id === detailInquiryId) ?? null)
        : null,
    [inquiries, detailInquiryId],
  );

  const menuInquiry = useMemo(
    () =>
      menuState
        ? (inquiries.find((item) => item.id === menuState.inquiryId) ?? null)
        : null,
    [inquiries, menuState],
  );

  const closeMenu = useCallback((restoreFocus = false) => {
    setMenuState((prev) => {
      if (restoreFocus && prev?.mode === "button" && prev.triggerId) {
        requestAnimationFrame(() => {
          document.getElementById(prev.triggerId!)?.focus();
        });
      }
      return null;
    });
  }, []);

  // Promote menu to top-layer when Popover API is available & clamp within viewport
  useLayoutEffect(() => {
    const el = menuRef.current;
    if (!el || !menuState || !menuInquiry) return;

    const supportsPopover =
      typeof HTMLElement !== "undefined" &&
      Object.hasOwn(HTMLElement.prototype, "popover");

    if (supportsPopover && !el.matches(":popover-open")) {
      try {
        el.showPopover();
      } catch {
        // Fallback to standard fixed stacking if already open
      }
    }

    const pad = 8;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const rect = el.getBoundingClientRect();

    let left = menuState.x;
    let top = menuState.y;

    if (menuState.mode === "button" && menuState.anchorRect) {
      left = menuState.anchorRect.right - rect.width;
      top = menuState.anchorRect.bottom + 6;
      if (top + rect.height > vh - pad) {
        top = menuState.anchorRect.top - rect.height - 6;
      }
    }

    left = Math.max(pad, Math.min(left, vw - rect.width - pad));
    top = Math.max(pad, Math.min(top, vh - rect.height - pad));

    el.style.left = `${Math.round(left)}px`;
    el.style.top = `${Math.round(top)}px`;

    const firstItem = el.querySelector<HTMLElement>(
      '[role="menuitem"]:not([disabled])',
    );
    firstItem?.focus();

    return () => {
      if (supportsPopover && el.matches(":popover-open")) {
        try {
          el.hidePopover();
        } catch {
          // Ignore if already closed
        }
      }
    };
  }, [menuState, menuInquiry]);

  // Dismiss menu cleanly on outside click, escape, scroll, or blur
  useEffect(() => {
    if (!menuState) return;

    function handlePointerDown(event: PointerEvent) {
      const target = event.target as Node | null;
      const el = menuRef.current;
      if (el && target && el.contains(target)) return;
      if (
        menuState?.triggerId &&
        target instanceof Element &&
        target.closest(`#${CSS.escape(menuState.triggerId)}`)
      ) {
        return;
      }
      closeMenu(false);
    }

    function handleScrollOrBlur() {
      closeMenu(false);
    }

    document.addEventListener("pointerdown", handlePointerDown, true);
    window.addEventListener("scroll", handleScrollOrBlur, true);
    window.addEventListener("blur", handleScrollOrBlur);
    window.addEventListener("resize", handleScrollOrBlur);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
      window.removeEventListener("scroll", handleScrollOrBlur, true);
      window.removeEventListener("blur", handleScrollOrBlur);
      window.removeEventListener("resize", handleScrollOrBlur);
    };
  }, [menuState, closeMenu]);

  function openMenuAtButton(
    event: React.MouseEvent<HTMLButtonElement>,
    lead: InquiryAdminOut,
    triggerId: string,
  ) {
    event.stopPropagation();
    if (menuState?.inquiryId === lead.id && menuState.mode === "button") {
      closeMenu(false);
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    setMenuState({
      inquiryId: lead.id,
      x: rect.right,
      y: rect.bottom + 6,
      anchorRect: {
        top: rect.top,
        bottom: rect.bottom,
        left: rect.left,
        right: rect.right,
      },
      mode: "button",
      triggerId,
    });
  }

  function openMenuAtPointer(
    event: React.MouseEvent<HTMLTableRowElement>,
    lead: InquiryAdminOut,
  ) {
    event.preventDefault();
    setMenuState({
      inquiryId: lead.id,
      x: event.clientX,
      y: event.clientY,
      mode: "pointer",
    });
  }

  function handleMenuKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      closeMenu(true);
      return;
    }
    if (event.key === "Tab") {
      closeMenu(false);
      return;
    }

    const el = menuRef.current;
    if (!el) return;
    const items = Array.from(
      el.querySelectorAll<HTMLElement>('[role="menuitem"]:not([disabled])'),
    );
    if (items.length === 0) return;

    const currentIndex = items.findIndex(
      (item) => item === document.activeElement,
    );

    if (event.key === "ArrowDown") {
      event.preventDefault();
      const next = (currentIndex + 1) % items.length;
      items[next]?.focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      const prev =
        currentIndex <= 0 ? items.length - 1 : currentIndex - 1;
      items[prev]?.focus();
    } else if (event.key === "Home") {
      event.preventDefault();
      items[0]?.focus();
    } else if (event.key === "End") {
      event.preventDefault();
      items[items.length - 1]?.focus();
    }
  }

  function handleQuickStatusUpdate(leadId: string, nextStatus: string) {
    closeMenu(false);
    startStatusTransition(async () => {
      const formData = new FormData();
      formData.set("inquiry_id", leadId);
      formData.set("status", nextStatus);
      await updateInquiryStatusAction(formData);
    });
  }

  async function handleCopyMenuEmail(lead: InquiryAdminOut) {
    try {
      await navigator.clipboard.writeText(lead.email);
      setCopiedId(lead.id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      setCopiedId(null);
    }
    closeMenu(false);
  }

  const counts = useMemo(() => {
    const map: Record<StatusFilter, number> = {
      ALL: inquiries.length,
      NEW: 0,
      IN_REVIEW: 0,
      PROPOSAL_SENT: 0,
      CONVERTED: 0,
      ARCHIVED: 0,
    };
    for (const item of inquiries) {
      if (item.status in map) {
        map[item.status as keyof typeof map] += 1;
      }
    }
    return map;
  }, [inquiries]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return inquiries.filter((lead) => {
      if (statusFilter !== "ALL" && lead.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        lead.name,
        lead.email,
        lead.company,
        lead.phone,
        lead.project_summary,
        lead.budget_range,
        lead.timeline,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [inquiries, statusFilter, query]);

  const activeTriageCount = counts.IN_REVIEW + counts.PROPOSAL_SENT;
  const popoverAttrs = { popover: "manual" } as Record<string, string>;

  return (
    <div className="space-y-6">
      {/* Compact Pipeline Summary Bar */}
      <section
        aria-label="Pipeline summary"
        className="grid grid-cols-2 gap-3 sm:grid-cols-4"
      >
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3.5 shadow-xs">
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground">Total</p>
            <p className="mt-0.5 font-heading text-2xl font-bold text-foreground tabular-nums">
              {counts.ALL}
            </p>
          </div>
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
            <IconInbox size={18} stroke={1.75} aria-hidden="true" />
          </span>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3.5 shadow-xs">
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground">New</p>
            <p className="mt-0.5 font-heading text-2xl font-bold text-foreground tabular-nums">
              {counts.NEW}
            </p>
          </div>
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/25 text-primary-foreground">
            <IconSparkles size={18} stroke={1.75} aria-hidden="true" />
          </span>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3.5 shadow-xs">
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground">
              In Triage
            </p>
            <p className="mt-0.5 font-heading text-2xl font-bold text-foreground tabular-nums">
              {activeTriageCount}
            </p>
          </div>
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary/12 text-secondary">
            <IconProgress size={18} stroke={1.75} aria-hidden="true" />
          </span>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3.5 shadow-xs">
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground">
              Converted
            </p>
            <p className="mt-0.5 font-heading text-2xl font-bold text-foreground tabular-nums">
              {counts.CONVERTED}
            </p>
          </div>
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/25 text-primary-foreground">
            <IconCircleCheck size={18} stroke={1.75} aria-hidden="true" />
          </span>
        </div>
      </section>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="group"
          aria-label="Filter inquiries by status"
          className="flex flex-wrap gap-1 rounded-xl border border-border bg-card p-1 shadow-xs"
        >
          {(["ALL", ...statuses] as const).map((status) => {
            const active = statusFilter === status;
            const label =
              status === "ALL" ? "All" : formatStatusLabel(status);
            return (
              <button
                key={status}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(status)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                  active
                    ? "bg-foreground font-semibold text-background"
                    : "font-medium text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                }`}
              >
                <span>{label}</span>
                <span
                  className={`tabular-nums ${
                    active ? "text-background/80" : "text-muted-foreground"
                  }`}
                >
                  {counts[status]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex h-10 items-center gap-2 rounded-xl border border-border bg-card px-3.5 shadow-xs focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring sm:w-72">
          <IconSearch
            size={16}
            stroke={1.75}
            className="shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
          <label htmlFor={searchId} className="visually-hidden">
            Search inquiries
          </label>
          <input
            id={searchId}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.currentTarget.value)}
            placeholder="Filter by lead, email, budget…"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            className="w-full min-w-0 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear inquiry search"
              className="inline-flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <IconX size={14} stroke={2} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Filtered Table or Empty Filter State */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-start gap-3 rounded-2xl border border-border bg-card p-8 text-sm text-muted-foreground shadow-xs">
          <span className="flex size-10 items-center justify-center rounded-xl bg-muted text-foreground">
            <IconFilterOff size={18} stroke={1.75} aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <p className="font-medium text-foreground">
              No inquiries match the current filters
            </p>
            <p>
              Try clearing your search term or switching back to all pipeline
              statuses.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setStatusFilter("ALL");
              setQuery("");
            }}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-border bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <IconFilterOff size={16} stroke={1.75} aria-hidden="true" />
            <span>Reset filters</span>
          </button>
        </div>
      ) : (
        <ResponsiveTable
          caption="Submitted project inquiries (right-click a row or use the 3-dots menu for full details and actions)"
          headers={["Lead", "Budget & Timeline", "Summary", "Status", "Actions"]}
        >
          {filtered.map((lead) => {
            const triggerId = `inquiry-actions-${lead.id}`;
            const isMenuOpen = menuState?.inquiryId === lead.id;

            return (
              <tr
                key={lead.id}
                onContextMenu={(event) => openMenuAtPointer(event, lead)}
                className={`transition-colors hover:bg-muted/25 ${
                  isMenuOpen ? "bg-muted/30" : ""
                }`}
              >
                <th
                  scope="row"
                  className="min-w-48 px-4 py-4 text-start font-medium text-foreground"
                >
                  <button
                    type="button"
                    onClick={() => setDetailInquiryId(lead.id)}
                    className="text-start font-semibold text-foreground break-words hover:text-secondary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    {lead.name}
                  </button>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-normal text-muted-foreground">
                    <a
                      href={`mailto:${lead.email}`}
                      className="inline-flex items-center gap-1 break-all hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      <IconMail
                        size={13}
                        stroke={1.75}
                        className="shrink-0"
                        aria-hidden="true"
                      />
                      <span>{lead.email}</span>
                    </a>
                    {lead.company && (
                      <span className="inline-flex items-center gap-1 break-words">
                        <IconBuilding
                          size={13}
                          stroke={1.75}
                          className="shrink-0"
                          aria-hidden="true"
                        />
                        <span>{lead.company}</span>
                      </span>
                    )}
                  </div>
                  {lead.phone && (
                    <div className="mt-2">
                      <a
                        href={`https://wa.me/${lead.phone.replace(/\D/g, "")}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-md bg-primary/20 px-2 py-0.5 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      >
                        <IconBrandWhatsapp
                          size={13}
                          stroke={2}
                          aria-hidden="true"
                        />
                        <span>{lead.phone}</span>
                        <IconArrowUpRight
                          size={12}
                          stroke={2}
                          aria-hidden="true"
                        />
                      </a>
                    </div>
                  )}
                </th>
                <td
                  data-label="Budget & Timeline"
                  className="px-4 py-4 text-muted-foreground"
                >
                  <div className="font-medium text-foreground tabular-nums">
                    {lead.budget_range || "Unspecified"}
                  </div>
                  {lead.timeline && (
                    <div className="mt-0.5 inline-flex items-center gap-1 text-xs">
                      <IconClock size={13} stroke={1.75} aria-hidden="true" />
                      <span>{lead.timeline}</span>
                    </div>
                  )}
                </td>
                <td
                  data-label="Summary"
                  className="max-w-md px-4 py-4 text-foreground"
                >
                  <button
                    type="button"
                    onClick={() => setDetailInquiryId(lead.id)}
                    className="group block w-full text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <p className="line-clamp-3 break-words">
                      {lead.project_summary}
                    </p>
                    <span className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-secondary group-hover:underline">
                      <IconEye size={12} stroke={2} aria-hidden="true" />
                      <span>Read full brief</span>
                    </span>
                  </button>
                </td>
                <td data-label="Status" className="px-4 py-4">
                  <StatusBadge status={lead.status} />
                </td>
                <td data-label="Actions" className="px-4 py-4 text-end">
                  <div className="inline-flex items-center justify-end gap-1.5">
                    <button
                      id={triggerId}
                      type="button"
                      aria-label={`Actions for ${lead.name}`}
                      aria-haspopup="menu"
                      aria-expanded={isMenuOpen}
                      aria-controls={isMenuOpen ? menuId : undefined}
                      onClick={(event) =>
                        openMenuAtButton(event, lead, triggerId)
                      }
                      className="inline-flex size-10 items-center justify-center rounded-xl border border-border bg-card text-foreground shadow-xs transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      <IconDotsVertical
                        size={18}
                        stroke={1.75}
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </ResponsiveTable>
      )}

      {/* Floating 3-Dots & Right-Click Action Menu */}
      {menuState && menuInquiry && (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label={`Actions for ${menuInquiry.name}`}
          onKeyDown={handleMenuKeyDown}
          style={{ top: menuState.y, left: menuState.x }}
          className="fixed inset-auto z-50 m-0 w-60 rounded-xl border border-border bg-card p-1.5 text-card-foreground shadow-xl"
          {...popoverAttrs}
        >
          <div className="border-b border-border px-3 py-2">
            <p className="truncate text-xs font-semibold text-foreground">
              {menuInquiry.name}
            </p>
            <p className="truncate text-[11px] text-muted-foreground">
              {menuInquiry.email}
            </p>
          </div>

          <div className="mt-1 space-y-0.5">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setDetailInquiryId(menuInquiry.id);
                closeMenu(false);
              }}
              className="flex min-h-9 w-full items-center gap-2.5 rounded-lg px-3 py-1.5 text-left text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
            >
              <IconEye size={15} stroke={1.75} aria-hidden="true" />
              <span>View full details</span>
            </button>

            {menuInquiry.status !== "CONVERTED" && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setConvertTarget(menuInquiry);
                  closeMenu(false);
                }}
                className="flex min-h-9 w-full items-center gap-2.5 rounded-lg px-3 py-1.5 text-left text-xs font-medium text-secondary transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
              >
                <IconSparkles size={15} stroke={1.75} aria-hidden="true" />
                <span>Convert to Client &amp; Project</span>
              </button>
            )}

            <a
              role="menuitem"
              href={`mailto:${menuInquiry.email}`}
              onClick={() => closeMenu(false)}
              className="flex min-h-9 w-full items-center gap-2.5 rounded-lg px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
            >
              <IconMail size={15} stroke={1.75} aria-hidden="true" />
              <span>Send email</span>
            </a>

            {menuInquiry.phone && (
              <a
                role="menuitem"
                href={`https://wa.me/${menuInquiry.phone.replace(/\D/g, "")}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => closeMenu(false)}
                className="flex min-h-9 w-full items-center gap-2.5 rounded-lg px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
              >
                <IconBrandWhatsapp
                  size={15}
                  stroke={1.75}
                  aria-hidden="true"
                />
                <span>Reply on WhatsApp</span>
              </a>
            )}

            <button
              type="button"
              role="menuitem"
              onClick={() => void handleCopyMenuEmail(menuInquiry)}
              className="flex min-h-9 w-full items-center gap-2.5 rounded-lg px-3 py-1.5 text-left text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
            >
              {copiedId === menuInquiry.id ? (
                <IconCheck size={15} stroke={2} aria-hidden="true" />
              ) : (
                <IconCopy size={15} stroke={1.75} aria-hidden="true" />
              )}
              <span>
                {copiedId === menuInquiry.id
                  ? "Email copied"
                  : "Copy email address"}
              </span>
            </button>
          </div>

          <div
            role="separator"
            className="my-1.5 border-t border-border"
          />

          <p className="px-3 py-1 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
            Set Status
          </p>

          <div className="space-y-0.5">
            {statuses.map((st) => {
              const isCurrent = menuInquiry.status === st;
              return (
                <button
                  key={st}
                  type="button"
                  role="menuitem"
                  disabled={statusPending || isCurrent}
                  onClick={() => handleQuickStatusUpdate(menuInquiry.id, st)}
                  className={`flex min-h-8 w-full items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-left text-xs transition-colors focus-visible:outline-none ${
                    isCurrent
                      ? "bg-muted/70 font-semibold text-foreground"
                      : "font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:bg-muted focus-visible:text-foreground"
                  }`}
                >
                  <span>{formatStatusLabel(st)}</span>
                  {isCurrent && (
                    <IconCheck
                      size={14}
                      stroke={2.2}
                      className="text-secondary"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Full Inquiry Details Dialog */}
      <ModalDialog
        open={detailInquiry !== null}
        onClose={() => setDetailInquiryId(null)}
        className="w-[min(44rem,calc(100vw-2rem))]"
        title={detailInquiry ? detailInquiry.name : "Inquiry Details"}
        description={
          detailInquiry
            ? detailInquiry.company
              ? `${detailInquiry.company} · Project Inquiry`
              : "Project Inquiry"
            : undefined
        }
      >
        {detailInquiry && (
          <InquiryDetailContent
            key={detailInquiry.id}
            inquiry={detailInquiry}
            onConvert={() => {
              const target = detailInquiry;
              setDetailInquiryId(null);
              setConvertTarget(target);
            }}
            onClose={() => setDetailInquiryId(null)}
          />
        )}
      </ModalDialog>

      {/* Convert to Client & Project Dialog */}
      <ModalDialog
        open={convertTarget !== null}
        onClose={() => setConvertTarget(null)}
        lightDismiss={false}
        title={
          convertTarget
            ? `Convert ${convertTarget.name} to Client`
            : "Convert Inquiry"
        }
        description="Creates the client organization, seeds the project in Discovery, and optionally issues a Magic Link."
      >
        {convertTarget && (
          <ConvertInquiryForm
            key={convertTarget.id}
            inquiry={convertTarget}
            onClose={() => setConvertTarget(null)}
          />
        )}
      </ModalDialog>
    </div>
  );
}
