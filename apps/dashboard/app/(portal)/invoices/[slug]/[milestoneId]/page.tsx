import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  IconArrowLeft,
  IconCreditCard,
  IconShieldCheck,
} from "@tabler/icons-react";
import { ApiError, createApiClient, type PortalProjectOut } from "@lerhem/api-client";
import { BrandLogo, Card } from "@lerhem/ui";
import { StatusBadge } from "@/components/StatusBadge";
import {
  formatMoney,
  formatStatusLabel,
  formatUtcDateTime,
} from "@/lib/formatters";
import { requireSession } from "@/lib/session";
import PrintInvoiceButton from "./PrintInvoiceButton";

export const metadata: Metadata = {
  title: "Milestone Invoice | leRhem Portal",
};

function isSafeHttpUrl(url: string | null | undefined): url is string {
  if (!url) return false;
  return url.startsWith("https://") || url.startsWith("http://");
}

async function InvoiceSheetContent({
  params,
}: {
  params: Promise<{ slug: string; milestoneId: string }>;
}) {
  const [{ accessToken, user }, { slug, milestoneId }] = await Promise.all([
    requireSession(),
    params,
  ]);

  let project: PortalProjectOut;
  try {
    project = await createApiClient({ accessToken }).portalGetProject(slug);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      notFound();
    }
    throw error;
  }

  const milestone = project.milestones.find((ms) => ms.id === milestoneId);
  if (!milestone) {
    notFound();
  }

  const currency = project.organization_currency || "USD";
  const formattedAmount = formatMoney(milestone.invoice_amount, currency);
  const isPaid = milestone.invoice_status === "PAID";
  const invoiceRef = `INV-${milestone.id.slice(0, 8).toUpperCase()}`;
  const backHref = user.role === "ADMIN" ? "/projects" : "/portal";

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-5 py-8 sm:px-8 sm:py-10">
      <div className="print-hidden flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href={backHref}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <IconArrowLeft size={14} stroke={1.75} aria-hidden="true" />
          <span>Back to {user.role === "ADMIN" ? "Projects" : "Portal"}</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2.5">
          {isSafeHttpUrl(milestone.payment_url) && !isPaid && (
            <a
              href={milestone.payment_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-secondary px-3.5 py-1.5 text-xs font-semibold text-secondary-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <IconCreditCard size={14} stroke={1.75} aria-hidden="true" />
              <span>Pay Invoice</span>
            </a>
          )}
          <PrintInvoiceButton />
        </div>
      </div>

      <Card className="invoice-sheet overflow-hidden border border-border bg-card p-6 shadow-xs sm:p-10">
        {/* Header */}
        <header className="flex flex-col justify-between gap-6 border-b border-border pb-8 sm:flex-row sm:items-start">
          <div className="space-y-3">
            <BrandLogo size="md" />
            <div className="space-y-0.5 text-xs text-muted-foreground">
              <p className="font-medium text-foreground">
                Rhema Joseph · Full-Stack Systems Architecture
              </p>
              <p>lerhem.dev · portal.lerhem.dev</p>
            </div>
          </div>

          <div className="space-y-2 sm:text-end">
            <StatusBadge tone={isPaid ? "primary" : "secondary"}>
              {isPaid ? "PAYMENT RECEIPT" : "MILESTONE INVOICE"}
            </StatusBadge>
            <h1 className="font-mono text-2xl font-bold tracking-tight text-foreground">
              {invoiceRef}
            </h1>
            <p className="text-xs font-medium text-muted-foreground">
              Invoice Status:{" "}
              <span className="font-semibold text-foreground">
                {formatStatusLabel(milestone.invoice_status)}
              </span>
            </p>
          </div>
        </header>

        {/* Billing & Project Metadata */}
        <section
          aria-label="Invoice details"
          className="grid grid-cols-1 gap-6 border-b border-border py-8 sm:grid-cols-2"
        >
          <div className="space-y-1.5">
            <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              Billed To
            </p>
            <p className="font-heading text-lg font-bold text-foreground">
              {project.organization_name}
            </p>
            <p className="text-sm text-muted-foreground">
              Project: <strong className="text-foreground">{project.name}</strong>
            </p>
            <p className="text-xs text-muted-foreground">
              Engagement status: {formatStatusLabel(project.status)}
            </p>
          </div>

          <dl className="space-y-2 text-sm sm:text-end">
            <div className="flex justify-between gap-4 sm:justify-end">
              <dt className="text-muted-foreground">Milestone status:</dt>
              <dd className="font-medium text-foreground">
                {formatStatusLabel(milestone.status)}
              </dd>
            </div>
            {milestone.due_date && (
              <div className="flex justify-between gap-4 sm:justify-end">
                <dt className="text-muted-foreground">Due date:</dt>
                <dd className="font-medium text-foreground tabular-nums">
                  {milestone.due_date}
                </dd>
              </div>
            )}
            {milestone.completed_at && (
              <div className="flex justify-between gap-4 sm:justify-end">
                <dt className="text-muted-foreground">Completed:</dt>
                <dd className="font-medium text-foreground tabular-nums">
                  {formatUtcDateTime(milestone.completed_at)}
                </dd>
              </div>
            )}
            {milestone.client_approved_at && (
              <div className="flex justify-between gap-4 sm:justify-end">
                <dt className="text-muted-foreground">Client sign-off:</dt>
                <dd className="inline-flex items-center gap-1 font-medium text-foreground tabular-nums">
                  <IconShieldCheck
                    size={14}
                    stroke={2}
                    className="text-primary-foreground"
                    aria-hidden="true"
                  />
                  <span>
                    {milestone.client_approved_by_name
                      ? `${milestone.client_approved_by_name} · `
                      : ""}
                    {formatUtcDateTime(milestone.client_approved_at)}
                  </span>
                </dd>
              </div>
            )}
          </dl>
        </section>

        {/* Line Items Table */}
        <section aria-label="Invoice line items" className="py-8">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                  <th scope="col" className="pb-3 pe-4">
                    Deliverable / Milestone
                  </th>
                  <th scope="col" className="pb-3 px-4 text-right">
                    Currency
                  </th>
                  <th scope="col" className="pb-3 ps-4 text-right">
                    Amount
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-border/70">
                  <td className="py-5 pe-4 align-top">
                    <p className="font-semibold text-foreground">
                      {milestone.title}
                    </p>
                    {milestone.description && (
                      <p className="mt-1 max-w-prose text-xs leading-relaxed text-muted-foreground">
                        {milestone.description}
                      </p>
                    )}
                  </td>
                  <td className="py-5 px-4 text-right align-top font-mono text-xs text-muted-foreground">
                    {currency}
                  </td>
                  <td className="py-5 ps-4 text-right align-top font-heading text-base font-bold text-foreground tabular-nums">
                    {formattedAmount || "—"}
                  </td>
                </tr>
              </tbody>
              <tfoot>
                <tr>
                  <th
                    scope="row"
                    colSpan={2}
                    className="pt-5 pe-4 text-right text-sm font-semibold text-muted-foreground"
                  >
                    {isPaid ? "Total Paid" : "Total Due"}
                  </th>
                  <td className="pt-5 ps-4 text-right font-heading text-2xl font-bold text-foreground tabular-nums">
                    {formattedAmount || "TBD"}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        {/* Footer Payment Summary */}
        <footer className="flex flex-col justify-between gap-4 border-t border-border pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center">
          <div>
            {isPaid ? (
              <p className="font-medium text-foreground">
                Payment confirmed. Thank you for building with leRhem.
              </p>
            ) : milestone.invoice_status === "SENT" ? (
              <p className="font-medium text-foreground">
                Invoice issued. Use the Pay Invoice button in your portal to
                complete checkout.
              </p>
            ) : (
              <p>
                Draft statement for record reference. Payment link will activate
                once invoice is issued.
              </p>
            )}
          </div>
          <p className="font-mono text-[11px] tabular-nums">
            Ref {milestone.id}
          </p>
        </footer>
      </Card>
    </div>
  );
}

export default function MilestoneInvoicePage({
  params,
}: {
  params: Promise<{ slug: string; milestoneId: string }>;
}) {
  return (
    <main className="min-h-screen bg-muted/40">
      <Suspense
        fallback={
          <div className="mx-auto max-w-4xl px-5 py-10 sm:px-8">
            <div
              role="status"
              aria-busy="true"
              className="h-96 animate-pulse rounded-2xl border border-border bg-card"
            />
          </div>
        }
      >
        <InvoiceSheetContent params={params} />
      </Suspense>
    </main>
  );
}
