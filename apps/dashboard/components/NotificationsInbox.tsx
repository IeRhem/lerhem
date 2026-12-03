"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  IconAlertTriangle,
  IconArrowRight,
  IconBell,
  IconBolt,
  IconCheck,
} from "@tabler/icons-react";
import type { NotificationOut } from "@lerhem/api-client";
import { StatusBadge } from "@/components/StatusBadge";
import SubmitButton from "@/components/SubmitButton";
import { formatStatusLabel, formatUtcDateTime } from "@/lib/formatters";

function isSafeInternalPath(url: string | null | undefined): url is string {
  if (!url) return false;
  return url.startsWith("/") && !url.startsWith("//");
}

export default function NotificationsInbox({
  notifications,
  unreadCount,
  markReadAction,
  markAllReadAction,
  headingId = "notifications-heading",
  title = "Notifications",
  emptyHeading = "All caught up",
  emptyBody = "Updates and alerts will appear here.",
  maxInitial = 6,
  showChannels = true,
}: {
  notifications: NotificationOut[];
  unreadCount?: number;
  markReadAction: (formData: FormData) => Promise<void>;
  markAllReadAction: () => Promise<void>;
  headingId?: string;
  title?: string;
  emptyHeading?: string;
  emptyBody?: string;
  maxInitial?: number;
  showChannels?: boolean;
}) {
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [expanded, setExpanded] = useState(false);

  const computedUnread = useMemo(
    () =>
      unreadCount ??
      notifications.filter((item) => !item.is_read).length,
    [notifications, unreadCount],
  );

  const filtered = useMemo(() => {
    if (filter === "unread") {
      return notifications.filter((item) => !item.is_read);
    }
    return notifications;
  }, [notifications, filter]);

  const visibleItems = expanded ? filtered : filtered.slice(0, maxInitial);
  const hasMore = filtered.length > maxInitial;

  return (
    <section
      aria-labelledby={headingId}
      className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-6 py-4">
        <div className="flex items-center gap-2.5">
          <IconBell
            size={18}
            stroke={1.75}
            className="text-secondary"
            aria-hidden="true"
          />
          <h2
            id={headingId}
            className="font-heading text-lg font-bold text-foreground"
          >
            {title}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {notifications.length > 0 && (
            <div
              role="group"
              aria-label="Filter notifications"
              className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5 text-xs"
            >
              <button
                type="button"
                aria-pressed={filter === "all"}
                onClick={() => setFilter("all")}
                className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                  filter === "all"
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                All ({notifications.length})
              </button>
              <button
                type="button"
                aria-pressed={filter === "unread"}
                onClick={() => setFilter("unread")}
                className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                  filter === "unread"
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Unread ({computedUnread})
              </button>
            </div>
          )}

          {computedUnread > 0 && (
            <form action={markAllReadAction}>
              <SubmitButton
                variant="ghost"
                size="sm"
                pendingLabel="Clearing…"
                className="min-h-8 px-2.5 text-xs"
              >
                <IconCheck size={13} stroke={2} aria-hidden="true" />
                <span>Mark all read</span>
              </SubmitButton>
            </form>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="space-y-1 p-6 text-sm text-muted-foreground">
          <p className="font-medium text-foreground">
            {filter === "unread" && notifications.length > 0
              ? "No unread notifications"
              : emptyHeading}
          </p>
          <p>
            {filter === "unread" && notifications.length > 0
              ? "Switch to All to review recent activity."
              : emptyBody}
          </p>
        </div>
      ) : (
        <>
          <ul className="divide-y divide-border">
            {visibleItems.map((item) => {
              const isCritical = item.severity === "CRITICAL";
              const timestamp = formatUtcDateTime(item.created_at);
              return (
                <li
                  key={item.id}
                  className={`px-6 py-4 transition-colors ${
                    item.is_read ? "opacity-75" : "bg-muted/15"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted ${
                        isCritical ? "text-destructive" : "text-secondary"
                      }`}
                    >
                      {isCritical ? (
                        <IconAlertTriangle
                          size={16}
                          stroke={1.75}
                          aria-hidden="true"
                        />
                      ) : (
                        <IconBolt
                          size={16}
                          stroke={1.75}
                          aria-hidden="true"
                        />
                      )}
                    </span>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge
                          status={item.category}
                          tone={isCritical ? "destructive" : "neutral"}
                        >
                          {formatStatusLabel(item.category)}
                        </StatusBadge>
                        {showChannels && item.channels_delivered.length > 0 && (
                          <span className="text-xs text-muted-foreground">
                            via {item.channels_delivered.join(", ")}
                          </span>
                        )}
                        {timestamp && (
                          <time
                            dateTime={item.created_at}
                            className="text-xs text-muted-foreground tabular-nums"
                          >
                            {timestamp}
                          </time>
                        )}
                      </div>

                      <h3 className="text-sm font-semibold text-foreground break-words">
                        {isSafeInternalPath(item.action_url) ? (
                          <Link
                            href={item.action_url}
                            className="inline-flex items-center gap-1 hover:text-secondary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                          >
                            <span>{item.title}</span>
                            <IconArrowRight
                              size={13}
                              stroke={1.75}
                              aria-hidden="true"
                            />
                          </Link>
                        ) : (
                          item.title
                        )}
                      </h3>
                      <p className="text-xs text-muted-foreground break-words">
                        {item.body}
                      </p>

                      {!item.is_read && (
                        <form action={markReadAction} className="pt-1">
                          <input
                            type="hidden"
                            name="notification_id"
                            value={item.id}
                          />
                          <SubmitButton
                            variant="ghost"
                            size="sm"
                            pendingLabel="Marking…"
                            aria-label={`Mark "${item.title}" as read`}
                            className="min-h-8 px-2.5 text-xs"
                          >
                            <IconCheck
                              size={14}
                              stroke={2}
                              aria-hidden="true"
                            />
                            <span>Mark read</span>
                          </SubmitButton>
                        </form>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          {hasMore && (
            <div className="border-t border-border bg-muted/15 px-6 py-3 text-center">
              <button
                type="button"
                onClick={() => setExpanded((prev) => !prev)}
                className="text-xs font-semibold text-secondary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {expanded
                  ? "Show fewer notifications"
                  : `Show all (${filtered.length})`}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
