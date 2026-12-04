import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  ApiError,
  createApiClient,
  type PublicProposalOut,
} from "@lerhem/api-client";
import { BrandLogo, Card } from "@lerhem/ui";
import { StatusBadge } from "@/components/StatusBadge";
import { formatMoney, formatStatusLabel, formatUtcDateTime } from "@/lib/formatters";
import ProposalRespondForm from "./ProposalRespondForm";

export const metadata: Metadata = {
  title: "Project Proposal | leRhem",
};

async function ProposalDocument({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  let proposal: PublicProposalOut;
  try {
    proposal = await createApiClient().publicGetProposal(token);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) {
      notFound();
    }
    throw err;
  }

  const isFinal =
    proposal.status === "ACCEPTED" || proposal.status === "DECLINED";

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-5 py-10 sm:px-8">
      <Card className="overflow-hidden p-6 shadow-xs sm:p-10">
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
            <StatusBadge
              tone={proposal.status === "ACCEPTED" ? "primary" : "secondary"}
            >
              {formatStatusLabel(proposal.status)}
            </StatusBadge>
            <p className="font-heading text-3xl font-bold text-foreground tabular-nums">
              {formatMoney(proposal.total_amount, proposal.currency)}
            </p>
            {proposal.valid_until && (
              <p className="text-xs text-muted-foreground tabular-nums">
                Valid until {proposal.valid_until}
              </p>
            )}
          </div>
        </header>

        <section className="space-y-3 border-b border-border py-8">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Prepared for {proposal.client_name}
          </p>
          <h1 className="font-heading text-2xl font-bold text-foreground sm:text-3xl">
            {proposal.title}
          </h1>
          {proposal.summary && (
            <p className="max-w-prose text-sm leading-relaxed text-muted-foreground">
              {proposal.summary}
            </p>
          )}
          {proposal.scope_markdown && (
            <div className="mt-4 whitespace-pre-wrap rounded-xl border border-border bg-muted/20 p-5 text-sm leading-relaxed text-foreground">
              {proposal.scope_markdown}
            </div>
          )}
        </section>

        <section className="space-y-4 border-b border-border py-8">
          <h2 className="font-heading text-lg font-bold text-foreground">
            Deliverables &amp; Milestone Schedule
          </h2>
          {proposal.items.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No line items specified.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-medium">Deliverable</th>
                    <th className="px-4 py-3 font-medium">Target Date</th>
                    <th className="px-4 py-3 font-medium text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {proposal.items.map((item) => (
                    <tr key={item.id}>
                      <td className="px-4 py-3">
                        <p className="font-medium text-foreground">
                          {item.title}
                        </p>
                        {item.description && (
                          <p className="text-xs text-muted-foreground">
                            {item.description}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground tabular-nums">
                        {item.due_date || "TBD"}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-foreground tabular-nums">
                        {formatMoney(item.amount, proposal.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="pt-8">
          {isFinal ? (
            <div className="space-y-1 rounded-xl border border-border bg-muted/25 p-5 text-sm">
              <p className="font-semibold text-foreground">
                Proposal {formatStatusLabel(proposal.status)}
              </p>
              {proposal.accepted_by_name && (
                <p className="text-muted-foreground">
                  Signed by {proposal.accepted_by_name}
                  {proposal.accepted_at
                    ? ` on ${formatUtcDateTime(proposal.accepted_at)}`
                    : ""}
                </p>
              )}
              {proposal.client_feedback && (
                <p className="text-muted-foreground">
                  Notes: {proposal.client_feedback}
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <h2 className="font-heading text-lg font-bold text-foreground">
                Your Decision
              </h2>
              <ProposalRespondForm
                publicToken={proposal.public_token}
                defaultName={proposal.client_name}
              />
            </div>
          )}
        </section>
      </Card>
    </div>
  );
}

export default function PublicProposalPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <main className="min-h-screen bg-muted/50">
      <Suspense
        fallback={
          <div className="mx-auto max-w-4xl px-5 py-10 sm:px-8">
            <div className="h-64 animate-pulse rounded-2xl border border-border bg-card" />
          </div>
        }
      >
        <ProposalDocument params={params} />
      </Suspense>
    </main>
  );
}
