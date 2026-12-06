import Link from "next/link";
import { Suspense } from "react";
import {
  IconArrowLeft,
  IconBriefcase,
  IconBuilding,
  IconCalendar,
  IconCircleCheck,
  IconCircleDashed,
  IconCreditCard,
  IconDownload,
  IconExternalLink,
  IconFile,
  IconFileDescription,
  IconHeartbeat,
  IconLogout,
  IconProgress,
  IconReceipt,
  IconShieldCheck,
  IconWorld,
} from "@tabler/icons-react";
import { createApiClient } from "@lerhem/api-client";
import { BrandMark, Button, Card, ThemeToggle } from "@lerhem/ui";
import { logoutAction } from "@/app/actions/auth";
import {
  approveMilestoneAction,
  markAllPortalNotificationsReadAction,
  markPortalNotificationReadAction,
} from "@/app/actions/portal";
import NotificationsInbox from "@/components/NotificationsInbox";
import { StatusBadge, type StatusTone } from "@/components/StatusBadge";
import SubmitButton from "@/components/SubmitButton";
import {
  formatMoney,
  formatStatusLabel,
  formatUtcDateTime,
} from "@/lib/formatters";
import { requireSession } from "@/lib/session";
import PortalClientCommentForm from "./PortalClientCommentForm";
import PortalSecurityModal from "./PortalSecurityModal";
import PortalTestimonialForm from "./PortalTestimonialForm";

function renderMilestoneIcon(status: string) {
  switch (status) {
    case "COMPLETED":
      return (
        <IconCircleCheck
          size={18}
          stroke={1.75}
          className="shrink-0 text-primary-foreground"
          aria-hidden="true"
        />
      );
    case "IN_PROGRESS":
      return (
        <IconProgress
          size={18}
          stroke={1.75}
          className="shrink-0 text-secondary"
          aria-hidden="true"
        />
      );
    default:
      return (
        <IconCircleDashed
          size={18}
          stroke={1.75}
          className="shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
      );
  }
}

function invoiceTone(status: string): StatusTone {
  switch (status) {
    case "PAID":
      return "primary";
    case "SENT":
      return "secondary";
    default:
      return "neutral";
  }
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function ClientPortalContent() {
  const { user, accessToken } = await requireSession();
  const api = createApiClient({ accessToken });
  const [projects, billing, notifications, sessions] = await Promise.all([
    api.portalListProjects(),
    api.portalGetBilling(),
    api.listNotifications(),
    api.listSessions(),
  ]);

  const pendingApprovals = projects.flatMap((p) =>
    p.milestones
      .filter((m) => m.status === "COMPLETED" && !m.client_approved_at)
      .map((m) => ({ projectName: p.name, milestone: m })),
  );
  const unpaidInvoices = projects.flatMap((p) =>
    p.milestones
      .filter((m) => m.invoice_status === "SENT" && m.payment_url)
      .map((m) => ({
        projectName: p.name,
        currency: p.organization_currency || "USD",
        milestone: m,
      })),
  );
  const proposals = billing.proposals ?? [];
  const standaloneInvoices = billing.standalone_invoices ?? [];
  const pendingProposals = proposals.filter((p) => p.status === "SENT");
  const unpaidStandaloneInvoices = standaloneInvoices.filter(
    (inv) => inv.status === "SENT",
  );
  const hasActionItems =
    pendingApprovals.length > 0 ||
    unpaidInvoices.length > 0 ||
    pendingProposals.length > 0 ||
    unpaidStandaloneInvoices.length > 0;

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-5 py-8 sm:px-8 sm:py-10">
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card px-6 py-5 shadow-xs">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <BrandMark size={30} />
            <p className="font-bitcount text-2xl text-secondary">leRhem Portal</p>
          </div>
          <h1 className="mt-1 font-heading text-2xl font-bold text-foreground sm:text-3xl">
            Hello, {user.full_name || user.email}
          </h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Live milestone progress, invoices, and deliverable feedback on your
            builds.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {user.role === "ADMIN" && (
            <Link
              href="/overview"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <IconArrowLeft size={14} stroke={1.75} aria-hidden="true" />
              <span>Admin OS</span>
            </Link>
          )}
          <ThemeToggle variant="compact" />
          <PortalSecurityModal user={user} sessions={sessions} />
          <form action={logoutAction}>
            <Button type="submit" variant="ghost" size="sm">
              <IconLogout size={15} stroke={1.75} aria-hidden="true" />
              <span>Sign out</span>
            </Button>
          </form>
        </div>
      </header>

      {hasActionItems && (
        <section
          aria-label="Items needing your action"
          className="rounded-2xl border border-secondary/35 bg-secondary/10 p-5 shadow-xs"
        >
          <p className="font-heading text-sm font-bold text-foreground">
            Needs Your Action
          </p>
          <ul className="mt-2 space-y-1.5 text-xs text-muted-foreground">
            {pendingProposals.map((proposal) => (
              <li key={`prop-${proposal.id}`}>
                <strong className="text-foreground">{proposal.title}</strong> —{" "}
                Proposal ({formatMoney(proposal.total_amount, proposal.currency)}
                ) is awaiting your review.{" "}
                <Link
                  href={`/proposals/${proposal.public_token}`}
                  className="font-semibold text-secondary underline-offset-2 hover:underline"
                >
                  Review &amp; respond
                </Link>
              </li>
            ))}
            {pendingApprovals.map(({ projectName, milestone }) => (
              <li key={`app-${milestone.id}`}>
                <strong className="text-foreground">{projectName}</strong> —{" "}
                &ldquo;{milestone.title}&rdquo; is completed and ready for your
                approval below.
              </li>
            ))}
            {unpaidInvoices.map(({ projectName, currency, milestone }) => (
              <li key={`inv-${milestone.id}`}>
                <strong className="text-foreground">{projectName}</strong> —
                Invoice for &ldquo;{milestone.title}&rdquo; (
                {formatMoney(milestone.invoice_amount, currency)}) is ready for
                payment.
              </li>
            ))}
            {unpaidStandaloneInvoices.map((inv) => (
              <li key={`sinv-${inv.id}`}>
                <strong className="text-foreground">
                  {inv.invoice_number} · {inv.title}
                </strong>{" "}
                — {formatMoney(inv.amount, inv.currency)} is due
                {inv.due_date ? ` (${inv.due_date})` : ""}.
                {inv.payment_url ? (
                  <>
                    {" "}
                    <a
                      href={inv.payment_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-secondary underline-offset-2 hover:underline"
                    >
                      Pay now
                    </a>
                  </>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      )}

      {notifications.length > 0 && (
        <NotificationsInbox
          notifications={notifications}
          markReadAction={markPortalNotificationReadAction}
          markAllReadAction={markAllPortalNotificationsReadAction}
          headingId="portal-notifications-heading"
          title="Recent Updates"
          emptyHeading="No updates yet"
          emptyBody="Milestone completions, invoice links, and deliverable replies appear here."
          maxInitial={4}
          showChannels={false}
        />
      )}

      {projects.length === 0 ? (
        <Card className="space-y-3 p-8 text-sm text-muted-foreground">
          <span className="flex size-10 items-center justify-center rounded-xl bg-muted text-foreground">
            <IconBriefcase size={18} stroke={1.75} aria-hidden="true" />
          </span>
          <p className="font-medium text-foreground">
            No active projects assigned yet
          </p>
          <p className="max-w-prose">
            Once your engagement kicks off, milestones, invoices, and deliverables
            appear here automatically.
          </p>
        </Card>
      ) : (
        <div className="space-y-8">
          {projects.map((project) => {
            const progress = Math.max(0, Math.min(100, project.progress_percent));
            const currency = project.organization_currency || "USD";

            return (
              <Card key={project.id} className="overflow-hidden p-0 shadow-xs">
                {/* Project Header */}
                <div className="flex flex-col gap-5 border-b border-border bg-muted/25 p-6 sm:flex-row sm:items-start sm:justify-between sm:p-8">
                  <div className="min-w-0 flex-1 space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge
                        tone="secondary"
                        icon={
                          <IconBuilding
                            size={13}
                            stroke={2}
                            aria-hidden="true"
                          />
                        }
                      >
                        {project.organization_name}
                      </StatusBadge>
                      <StatusBadge status={project.status} />
                      {project.target_launch_date && (
                        <StatusBadge
                          tone="outline"
                          icon={
                            <IconCalendar
                              size={13}
                              stroke={1.75}
                              aria-hidden="true"
                            />
                          }
                        >
                          Target: {project.target_launch_date}
                        </StatusBadge>
                      )}
                    </div>

                    <h2 className="font-heading text-2xl font-bold text-foreground sm:text-3xl">
                      {project.name}
                    </h2>
                    {project.summary && (
                      <p className="max-w-prose text-sm leading-relaxed text-muted-foreground">
                        {project.summary}
                      </p>
                    )}

                    {(project.staging_url || project.production_url) && (() => {
                      const normUrl = (u?: string | null) =>
                        (u ?? "").trim().replace(/\/+$/, "");
                      const stagingTarget = normUrl(project.staging_url);
                      const prodTarget = normUrl(project.production_url);
                      const stagingMon = stagingTarget
                        ? project.endpoints?.find(
                            (e) =>
                              e.environment === "STAGING" &&
                              normUrl(e.url) === stagingTarget,
                          )
                        : undefined;
                      const prodMon = prodTarget
                        ? project.endpoints?.find(
                            (e) =>
                              e.environment === "PRODUCTION" &&
                              normUrl(e.url) === prodTarget,
                          )
                        : undefined;
                      return (
                        <div className="flex flex-wrap items-center gap-2.5 pt-1">
                          {project.staging_url && (
                            <a
                              href={project.staging_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-secondary hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                            >
                              <IconWorld
                                size={14}
                                stroke={1.75}
                                aria-hidden="true"
                              />
                              <span>Staging Preview</span>
                              {stagingMon && stagingMon.is_up !== null && (
                                <span
                                  className={`ms-1 inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                                    stagingMon.is_up
                                      ? "bg-primary/20 text-foreground"
                                      : "bg-destructive/15 text-destructive"
                                  }`}
                                >
                                  <IconHeartbeat
                                    size={11}
                                    stroke={2}
                                    aria-hidden="true"
                                  />
                                  {stagingMon.is_up
                                    ? stagingMon.last_latency_ms
                                      ? `${stagingMon.last_latency_ms}ms`
                                      : "Online"
                                    : "Down"}
                                </span>
                              )}
                              <IconExternalLink
                                size={12}
                                stroke={2}
                                aria-hidden="true"
                              />
                            </a>
                          )}
                          {project.production_url && (
                            <a
                              href={project.production_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-lg bg-foreground px-3 py-1.5 text-xs font-semibold text-background hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                            >
                              <span>Live Production</span>
                              {prodMon && prodMon.is_up !== null && (
                                <span
                                  className={`ms-1 inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                                    prodMon.is_up
                                      ? "bg-primary text-primary-foreground"
                                      : "bg-destructive text-secondary-foreground"
                                  }`}
                                >
                                  <IconHeartbeat
                                    size={11}
                                    stroke={2}
                                    aria-hidden="true"
                                  />
                                  {prodMon.is_up
                                    ? prodMon.last_latency_ms
                                      ? `${prodMon.last_latency_ms}ms`
                                      : "Online"
                                    : "Down"}
                                </span>
                              )}
                              <IconExternalLink
                                size={12}
                                stroke={2}
                                aria-hidden="true"
                              />
                            </a>
                          )}
                        </div>
                      );
                    })()}
                  </div>

                  <div className="w-full shrink-0 space-y-2 sm:w-52 sm:text-end">
                    <div className="flex items-baseline justify-between gap-2 sm:block">
                      <span className="text-xs font-medium text-muted-foreground">
                        Milestone Progress
                      </span>
                      <p className="font-heading text-3xl font-bold text-foreground tabular-nums">
                        {progress}%
                      </p>
                    </div>
                    <div
                      role="progressbar"
                      aria-label={`Milestone progress for ${project.name}`}
                      aria-valuenow={progress}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      className="h-2.5 w-full overflow-hidden rounded-md bg-muted"
                    >
                      <div
                        className="h-full rounded-md bg-secondary transition-[width] duration-200"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Project Body: Milestones & Active Deliverables */}
                <div className="grid grid-cols-1 divide-y divide-border lg:grid-cols-2 lg:divide-x lg:divide-y-0">
                  <section
                    aria-label="Milestones"
                    className="space-y-4 p-6 sm:p-8"
                  >
                    <h3 className="font-heading text-lg font-semibold text-foreground">
                      Milestones &amp; Invoices
                    </h3>
                    {project.milestones.length === 0 ? (
                      <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
                        Milestones are being scheduled.
                      </p>
                    ) : (
                      <ol className="space-y-3">
                        {project.milestones.map((ms) => {
                          const formattedAmount = formatMoney(
                            ms.invoice_amount,
                            currency,
                          );
                          const hasInvoice =
                            ms.invoice_status !== "NONE" ||
                            Boolean(formattedAmount);

                          return (
                            <li
                              key={ms.id}
                              className="space-y-2 rounded-xl border border-border bg-muted/20 p-4"
                            >
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <div className="flex min-w-0 flex-1 items-start gap-2.5">
                                  <span className="mt-0.5">
                                    {renderMilestoneIcon(ms.status)}
                                  </span>
                                  <div className="min-w-0 flex-1">
                                    <p className="text-sm font-semibold text-foreground break-words">
                                      {ms.title}
                                    </p>
                                    {ms.description && (
                                      <p className="mt-0.5 text-xs text-muted-foreground break-words">
                                        {ms.description}
                                      </p>
                                    )}
                                  </div>
                                </div>
                                <StatusBadge status={ms.status} />
                              </div>

                              {(ms.due_date ||
                                hasInvoice ||
                                ms.payment_url ||
                                ms.client_approved_at ||
                                ms.status === "COMPLETED") && (
                                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2.5 text-xs">
                                  <div className="flex flex-wrap items-center gap-2">
                                    {ms.due_date && (
                                      <span className="inline-flex items-center gap-1 text-muted-foreground tabular-nums">
                                        <IconCalendar
                                          size={13}
                                          stroke={1.75}
                                          aria-hidden="true"
                                        />
                                        <span>Due {ms.due_date}</span>
                                      </span>
                                    )}
                                    {hasInvoice && (
                                      <StatusBadge
                                        tone={invoiceTone(ms.invoice_status)}
                                        icon={
                                          <IconReceipt
                                            size={12}
                                            stroke={1.75}
                                            aria-hidden="true"
                                          />
                                        }
                                      >
                                        {formattedAmount
                                          ? `${formattedAmount} · `
                                          : ""}
                                        {formatStatusLabel(ms.invoice_status)}
                                      </StatusBadge>
                                    )}
                                    {ms.client_approved_at && (
                                      <StatusBadge
                                        tone="primary"
                                        icon={
                                          <IconShieldCheck
                                            size={12}
                                            stroke={2}
                                            aria-hidden="true"
                                          />
                                        }
                                      >
                                        Approved
                                        {ms.client_approved_by_name
                                          ? ` by ${ms.client_approved_by_name}`
                                          : ""}
                                        {" · "}
                                        {formatUtcDateTime(
                                          ms.client_approved_at,
                                        )}
                                      </StatusBadge>
                                    )}
                                  </div>

                                  <div className="flex flex-wrap items-center gap-2">
                                    {ms.status === "COMPLETED" &&
                                      !ms.client_approved_at && (
                                        <form action={approveMilestoneAction}>
                                          <input
                                            type="hidden"
                                            name="milestone_id"
                                            value={ms.id}
                                          />
                                          <SubmitButton
                                            variant="outline"
                                            size="sm"
                                            pendingLabel="Approving…"
                                            aria-label={`Approve milestone "${ms.title}"`}
                                          >
                                            <IconShieldCheck
                                              size={13}
                                              stroke={1.75}
                                              aria-hidden="true"
                                            />
                                            <span>Approve Deliverable</span>
                                          </SubmitButton>
                                        </form>
                                      )}

                                    {hasInvoice && (
                                      <Link
                                        href={`/invoices/${project.slug}/${ms.id}`}
                                        className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 font-medium text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                                      >
                                        <IconReceipt
                                          size={13}
                                          stroke={1.75}
                                          aria-hidden="true"
                                        />
                                        <span>
                                          {ms.invoice_status === "PAID"
                                            ? "Receipt"
                                            : "View Invoice"}
                                        </span>
                                      </Link>
                                    )}

                                    {ms.payment_url &&
                                      ms.invoice_status !== "PAID" && (
                                        <a
                                          href={ms.payment_url}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-flex min-h-8 items-center gap-1.5 rounded-lg bg-secondary px-3 py-1.5 font-semibold text-secondary-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                                        >
                                          <IconCreditCard
                                            size={13}
                                            stroke={1.75}
                                            aria-hidden="true"
                                          />
                                          <span>Pay Invoice</span>
                                        </a>
                                      )}
                                  </div>
                                </div>
                              )}
                            </li>
                          );
                        })}
                      </ol>
                    )}
                  </section>

                  <section
                    aria-label="Deliverable tasks"
                    className="space-y-4 p-6 sm:p-8"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-heading text-lg font-semibold text-foreground">
                        Active Deliverables
                      </h3>
                      {project.visible_tasks.length > 0 && (
                        <StatusBadge tone="neutral" className="tabular-nums">
                          {
                            project.visible_tasks.filter(
                              (t) => t.status === "DONE",
                            ).length
                          }
                          /{project.visible_tasks.length} done
                        </StatusBadge>
                      )}
                    </div>
                    {project.visible_tasks.length === 0 ? (
                      <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
                        No client-facing deliverables posted yet.
                      </p>
                    ) : (
                      <div className="space-y-4">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-muted-foreground tabular-nums">
                          <span className="rounded-md bg-muted px-2 py-0.5">
                            In Progress:{" "}
                            <strong className="text-foreground">
                              {
                                project.visible_tasks.filter(
                                  (t) => t.status === "IN_PROGRESS",
                                ).length
                              }
                            </strong>
                          </span>
                          <span className="rounded-md bg-muted px-2 py-0.5">
                            In Review:{" "}
                            <strong className="text-foreground">
                              {
                                project.visible_tasks.filter(
                                  (t) => t.status === "IN_REVIEW",
                                ).length
                              }
                            </strong>
                          </span>
                          <span className="rounded-md bg-muted px-2 py-0.5">
                            Done:{" "}
                            <strong className="text-foreground">
                              {
                                project.visible_tasks.filter(
                                  (t) => t.status === "DONE",
                                ).length
                              }
                            </strong>
                          </span>
                        </div>

                        {project.visible_tasks.map((task) => (
                          <div
                            key={task.id}
                            className="rounded-xl border border-border bg-background p-4"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <h4 className="font-medium text-foreground break-words">
                                {task.title}
                              </h4>
                              <div className="flex flex-wrap items-center gap-1.5">
                                {task.due_date && (
                                  <span className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-0.5 text-[11px] text-muted-foreground tabular-nums">
                                    <IconCalendar
                                      size={11}
                                      stroke={1.75}
                                      aria-hidden="true"
                                    />
                                    {task.due_date}
                                  </span>
                                )}
                                <StatusBadge status={task.status} />
                              </div>
                            </div>
                            {task.description && (
                              <p className="mt-1.5 text-sm text-muted-foreground break-words">
                                {task.description}
                              </p>
                            )}

                            {task.comments.length > 0 && (
                              <div className="mt-3 space-y-1.5 rounded-lg border border-border/60 bg-muted/20 p-3 text-xs">
                                {task.comments.map((c) => (
                                  <p
                                    key={c.id}
                                    className="text-muted-foreground break-words"
                                  >
                                    <strong className="text-foreground">
                                      {c.author_name}:
                                    </strong>{" "}
                                    {c.body}
                                  </p>
                                ))}
                              </div>
                            )}

                            <PortalClientCommentForm
                              taskId={task.id}
                              taskTitle={task.title}
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                </div>

                {(project.documents?.length ?? 0) > 0 && (
                  <section
                    aria-label="Project documents"
                    className="border-t border-border bg-muted/15 p-6 sm:p-8"
                  >
                    <h3 className="flex items-center gap-2 font-heading text-base font-semibold text-foreground">
                      <IconFile
                        size={17}
                        stroke={1.75}
                        className="text-secondary"
                        aria-hidden="true"
                      />
                      <span>Project Files ({project.documents?.length})</span>
                    </h3>
                    <ul className="mt-3 divide-y divide-border/70 rounded-xl border border-border bg-background">
                      {project.documents?.map((doc) => (
                        <li
                          key={doc.id}
                          className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-foreground break-words">
                              {doc.title}
                            </p>
                            <p className="font-mono text-[11px] text-muted-foreground tabular-nums">
                              {doc.original_filename} ·{" "}
                              {formatBytes(doc.size_bytes)}
                            </p>
                          </div>
                          <a
                            href={`/api/portal/documents/${doc.id}`}
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 font-medium text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                          >
                            <IconDownload
                              size={14}
                              stroke={1.75}
                              aria-hidden="true"
                            />
                            <span>Download</span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                {project.status === "COMPLETED" && (
                  <PortalTestimonialForm
                    projectSlug={project.slug}
                    projectName={project.name}
                  />
                )}
              </Card>
            );
          })}
        </div>
      )}
      {(proposals.length > 0 || standaloneInvoices.length > 0) && (
        <section
          aria-label="Proposals and standalone invoices"
          className="grid grid-cols-1 gap-6 lg:grid-cols-2"
        >
          {proposals.length > 0 && (
            <Card className="space-y-4 p-6 shadow-xs">
              <div className="flex items-center gap-2">
                <IconFileDescription
                  size={18}
                  stroke={1.75}
                  className="text-secondary"
                  aria-hidden="true"
                />
                <h2 className="font-heading text-lg font-semibold text-foreground">
                  Proposals ({proposals.length})
                </h2>
              </div>
              <ul className="space-y-3">
                {proposals.map((prop) => (
                  <li
                    key={prop.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/20 p-4"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-sm font-semibold text-foreground break-words">
                        {prop.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground tabular-nums">
                        <span className="font-medium text-foreground">
                          {formatMoney(prop.total_amount, prop.currency)}
                        </span>
                        {prop.valid_until && (
                          <span>· Valid until {prop.valid_until}</span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={prop.status} />
                      <Link
                        href={`/proposals/${prop.public_token}`}
                        className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      >
                        <span>
                          {prop.status === "SENT" ? "Review" : "View"}
                        </span>
                        <IconExternalLink
                          size={12}
                          stroke={2}
                          aria-hidden="true"
                        />
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {standaloneInvoices.length > 0 && (
            <Card className="space-y-4 p-6 shadow-xs">
              <div className="flex items-center gap-2">
                <IconReceipt
                  size={18}
                  stroke={1.75}
                  className="text-secondary"
                  aria-hidden="true"
                />
                <h2 className="font-heading text-lg font-semibold text-foreground">
                  Invoices &amp; Retainers ({standaloneInvoices.length})
                </h2>
              </div>
              <ul className="space-y-3">
                {standaloneInvoices.map((inv) => (
                  <li
                    key={inv.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/20 p-4"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-sm font-semibold text-foreground break-words">
                        {inv.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground tabular-nums">
                        <span className="font-mono text-[11px]">
                          {inv.invoice_number}
                        </span>
                        <span className="font-medium text-foreground">
                          · {formatMoney(inv.amount, inv.currency)}
                        </span>
                        {inv.due_date && <span>· Due {inv.due_date}</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge tone={invoiceTone(inv.status)}>
                        {formatStatusLabel(inv.status)}
                      </StatusBadge>
                      {inv.payment_url && inv.status === "SENT" && (
                        <a
                          href={inv.payment_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-8 items-center gap-1.5 rounded-lg bg-secondary px-3 py-1.5 text-xs font-semibold text-secondary-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                        >
                          <IconCreditCard
                            size={13}
                            stroke={1.75}
                            aria-hidden="true"
                          />
                          <span>Pay</span>
                        </a>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </section>
      )}
    </div>
  );
}

export default function ClientPortalPage() {
  return (
    <main className="min-h-screen bg-muted/50">
      <Suspense
        fallback={
          <div className="mx-auto max-w-5xl px-5 py-8 sm:px-8 sm:py-10">
            <div
              role="status"
              aria-busy="true"
              className="h-24 animate-pulse rounded-2xl border border-border bg-card"
            />
          </div>
        }
      >
        <ClientPortalContent />
      </Suspense>
    </main>
  );
}
