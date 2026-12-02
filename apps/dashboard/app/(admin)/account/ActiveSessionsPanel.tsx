"use client";

import { useActionState } from "react";
import {
  IconCircleCheck,
  IconClock,
  IconDeviceLaptop,
  IconDeviceMobile,
  IconHistory,
  IconKey,
  IconLogout,
  IconShieldLock,
  IconTrash,
  IconWorld,
} from "@tabler/icons-react";
import type { SessionOut } from "@lerhem/api-client";
import {
  logoutAction,
  revokeOtherSessionsAction,
  revokeSessionAction,
  type AuthFormState,
} from "@/app/actions/auth";
import { StatusBadge } from "@/components/StatusBadge";
import SubmitButton from "@/components/SubmitButton";

const initialState: AuthFormState = {};

const utcDateFormatter = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

function formatUtcTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return `${utcDateFormatter.format(date)} UTC`;
}

export default function ActiveSessionsPanel({
  sessions,
}: {
  sessions: SessionOut[];
}) {
  const [revokeOthersState, revokeOthersAction, revokeOthersPending] =
    useActionState(revokeOtherSessionsAction, initialState);

  const otherCount = sessions.filter((s) => !s.is_current).length;

  return (
    <section
      id="active-sessions"
      aria-labelledby="active-sessions-heading"
      className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted/25 px-6 py-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
            <IconShieldLock size={18} stroke={1.75} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2
              id="active-sessions-heading"
              className="font-heading text-lg font-bold text-foreground"
            >
              Active Sessions
            </h2>
            <p className="text-xs text-muted-foreground tabular-nums">
              {sessions.length} active{" "}
              {sessions.length === 1 ? "session" : "sessions"} across your
              devices
            </p>
          </div>
        </div>

        {otherCount > 0 && (
          <form action={revokeOthersAction}>
            <SubmitButton
              variant="outline"
              size="sm"
              disabled={revokeOthersPending}
              pendingLabel="Signing out…"
            >
              <IconLogout size={15} stroke={1.75} aria-hidden="true" />
              <span>Sign out other devices ({otherCount})</span>
            </SubmitButton>
          </form>
        )}
      </div>

      {revokeOthersState.error && (
        <p
          role="alert"
          aria-live="polite"
          className="mx-6 mt-4 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm font-medium text-destructive"
        >
          {revokeOthersState.error}
        </p>
      )}
      {revokeOthersState.success && (
        <p
          role="status"
          aria-live="polite"
          className="mx-6 mt-4 rounded-xl bg-primary/20 p-3 text-sm font-medium text-foreground"
        >
          {revokeOthersState.success}
        </p>
      )}

      {sessions.length === 0 ? (
        <div className="p-6 text-sm text-muted-foreground">
          No active session records found.
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {sessions.map((session) => {
            const isMobileOrTablet =
              session.device_type === "MOBILE" ||
              session.device_type === "TABLET";

            return (
              <li
                key={session.id}
                className="flex flex-col gap-4 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-start gap-3.5">
                  <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
                    {isMobileOrTablet ? (
                      <IconDeviceMobile
                        size={18}
                        stroke={1.75}
                        aria-hidden="true"
                      />
                    ) : (
                      <IconDeviceLaptop
                        size={18}
                        stroke={1.75}
                        aria-hidden="true"
                      />
                    )}
                  </span>

                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-foreground break-words">
                        {session.device_label}
                      </p>
                      {session.is_current && (
                        <StatusBadge
                          tone="primary"
                          icon={
                            <IconCircleCheck
                              size={13}
                              stroke={2}
                              aria-hidden="true"
                            />
                          }
                        >
                          Current session
                        </StatusBadge>
                      )}
                      <StatusBadge
                        tone="outline"
                        icon={
                          <IconKey
                            size={13}
                            stroke={1.75}
                            aria-hidden="true"
                          />
                        }
                      >
                        {session.auth_method === "MAGIC_LINK"
                          ? "Magic link"
                          : "Password"}
                      </StatusBadge>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <IconWorld
                          size={13}
                          stroke={1.75}
                          aria-hidden="true"
                        />
                        <span>{session.ip_address || "Localhost"}</span>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <IconHistory
                          size={13}
                          stroke={1.75}
                          aria-hidden="true"
                        />
                        <span>
                          Active {formatUtcTimestamp(session.last_active_at)}
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <IconClock
                          size={13}
                          stroke={1.75}
                          aria-hidden="true"
                        />
                        <span>
                          Expires {formatUtcTimestamp(session.expires_at)} ·{" "}
                          {session.remember_me ? "14-day" : "24-hour"}
                        </span>
                      </span>
                    </div>
                  </div>
                </div>

                <div className="shrink-0">
                  {session.is_current ? (
                    <form action={logoutAction}>
                      <SubmitButton
                        variant="outline"
                        size="sm"
                        pendingLabel="Signing out…"
                        aria-label="Sign out current session"
                      >
                        <IconLogout
                          size={15}
                          stroke={1.75}
                          aria-hidden="true"
                        />
                        <span>Sign out</span>
                      </SubmitButton>
                    </form>
                  ) : (
                    <form action={revokeSessionAction}>
                      <input
                        type="hidden"
                        name="session_id"
                        value={session.id}
                      />
                      <SubmitButton
                        variant="outline"
                        size="sm"
                        pendingLabel="Revoking…"
                        aria-label={`Revoke session on ${session.device_label}`}
                      >
                        <IconTrash
                          size={15}
                          stroke={1.75}
                          aria-hidden="true"
                        />
                        <span>Revoke</span>
                      </SubmitButton>
                    </form>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
