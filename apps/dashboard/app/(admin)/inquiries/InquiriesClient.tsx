"use client";

import { useActionState, useId, useMemo, useState } from "react";
import Link from "next/link";
import {
  IconArrowUpRight,
  IconBrandWhatsapp,
  IconBuilding,
  IconCheck,
  IconCircleCheck,
  IconClock,
  IconCopy,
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
import { formatStatusLabel } from "@/lib/formatters";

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

export default function InquiriesClient({
  inquiries,
}: {
  inquiries: InquiryAdminOut[];
}) {
  const searchId = useId();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [query, setQuery] = useState("");
  const [convertTarget, setConvertTarget] = useState<InquiryAdminOut | null>(
    null,
  );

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
          caption="Submitted project inquiries"
          headers={["Lead", "Budget & Timeline", "Summary", "Status", "Update"]}
        >
          {filtered.map((lead) => (
            <tr key={lead.id}>
              <th
                scope="row"
                className="min-w-48 px-4 py-4 text-start font-medium text-foreground"
              >
                <div className="break-words">{lead.name}</div>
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
                <p className="line-clamp-3 break-words">
                  {lead.project_summary}
                </p>
              </td>
              <td data-label="Status" className="px-4 py-4">
                <StatusBadge status={lead.status} />
              </td>
              <td data-label="Update" className="px-4 py-4">
                <div className="flex flex-wrap items-center gap-2">
                  <form
                    action={updateInquiryStatusAction}
                    className="flex flex-wrap items-center gap-2"
                  >
                    <input type="hidden" name="inquiry_id" value={lead.id} />
                    <label
                      htmlFor={`status-${lead.id}`}
                      className="visually-hidden"
                    >
                      Status for {lead.name}
                    </label>
                    <select
                      id={`status-${lead.id}`}
                      name="status"
                      defaultValue={lead.status}
                      className="min-h-10 rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      {statuses.map((st) => (
                        <option key={st} value={st}>
                          {formatStatusLabel(st)}
                        </option>
                      ))}
                    </select>
                    <SubmitButton
                      variant="outline"
                      size="sm"
                      pendingLabel="Saving…"
                      aria-label={`Save status for ${lead.name}`}
                    >
                      <IconCheck size={14} stroke={2} aria-hidden="true" />
                      <span>Save</span>
                    </SubmitButton>
                  </form>

                  {lead.status !== "CONVERTED" && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setConvertTarget(lead)}
                      aria-label={`Convert ${lead.name}'s inquiry to client project`}
                    >
                      <IconSparkles size={14} stroke={1.75} aria-hidden="true" />
                      <span>Convert</span>
                    </Button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </ResponsiveTable>
      )}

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
