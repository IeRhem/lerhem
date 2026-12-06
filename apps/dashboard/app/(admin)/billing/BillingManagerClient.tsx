"use client";

import {
  useActionState,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import Link from "next/link";
import {
  IconCheck,
  IconCopy,
  IconExternalLink,
  IconFileDescription,
  IconFolderPlus,
  IconPlus,
  IconReceipt,
  IconSend,
  IconTrash,
} from "@tabler/icons-react";
import type {
  BillingInvoiceItemOut,
  ClientOrganizationOut,
  ProposalOut,
} from "@lerhem/api-client";
import { Button, Card, Input, ModalDialog, Textarea } from "@lerhem/ui";
import {
  convertProposalToProjectAction,
  createProposalAction,
  createStandaloneInvoiceAction,
  deleteProposalAction,
  deleteStandaloneInvoiceAction,
  sendProposalAction,
  updateStandaloneInvoiceStatusAction,
  type BillingActionResult,
} from "@/app/actions/billing";
import { StatusBadge, type StatusTone } from "@/components/StatusBadge";
import SubmitButton from "@/components/SubmitButton";
import { formatMoney, formatStatusLabel } from "@/lib/formatters";

const currencies = ["USD", "NGN", "EUR", "GBP", "USDC"] as const;
const initialState: BillingActionResult = { ok: false };

function proposalTone(status: string): StatusTone {
  switch (status) {
    case "ACCEPTED":
      return "primary";
    case "SENT":
      return "secondary";
    case "DECLINED":
    case "EXPIRED":
      return "destructive";
    default:
      return "neutral";
  }
}

function invoiceTone(status: string, isOverdue: boolean): StatusTone {
  if (isOverdue) return "destructive";
  switch (status) {
    case "PAID":
      return "primary";
    case "SENT":
      return "secondary";
    default:
      return "neutral";
  }
}

interface DraftLineItem {
  id: string;
  title: string;
  description: string;
  amount: string;
  due_date: string;
}

export default function BillingManagerClient({
  proposals,
  invoices,
  clients,
  initialTab = "proposals",
}: {
  proposals: ProposalOut[];
  invoices: BillingInvoiceItemOut[];
  clients: ClientOrganizationOut[];
  initialTab?: "proposals" | "invoices";
}) {
  const [activeTab, setActiveTab] = useState<"proposals" | "invoices">(
    initialTab,
  );
  const [invoiceFilter, setInvoiceFilter] = useState<
    "ALL" | "OVERDUE" | "SENT" | "DRAFT" | "PAID"
  >("ALL");
  const [proposalModalOpen, setProposalModalOpen] = useState(false);
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<BillingActionResult | null>(null);

  const nextItemIdRef = useRef(2);
  const makeInitialDraftItems = (): DraftLineItem[] => [
    {
      id: `item-${nextItemIdRef.current++}`,
      title: "Phase 1 — Discovery & Architecture",
      description: "",
      amount: "1500",
      due_date: "",
    },
  ];
  const emptyProposalFields = {
    title: "",
    client_name: "",
    client_email: "",
    organization_id: "",
    currency: "USD",
    valid_until: "",
    summary: "",
    scope_markdown: "",
  };
  const makeInitialInvoiceFields = () => ({
    organization_id: clients[0]?.id ?? "",
    title: "",
    amount: "",
    currency: "USD",
    status: "SENT",
    due_date: "",
    payment_url: "",
  });

  const [draftItems, setDraftItems] = useState<DraftLineItem[]>([
    {
      id: "item-1",
      title: "Phase 1 — Discovery & Architecture",
      description: "",
      amount: "1500",
      due_date: "",
    },
  ]);
  const [proposalFields, setProposalFields] = useState(emptyProposalFields);
  const [invoiceFields, setInvoiceFields] = useState(makeInitialInvoiceFields);
  const [proposalNoticeDismissed, setProposalNoticeDismissed] = useState(false);
  const [invoiceNoticeDismissed, setInvoiceNoticeDismissed] = useState(false);

  const [proposalState, proposalFormAction] = useActionState(
    async (prev: BillingActionResult, formData: FormData) => {
      setProposalNoticeDismissed(false);
      const res = await createProposalAction(prev, formData);
      if (res.ok) {
        setProposalFields(emptyProposalFields);
        setDraftItems(makeInitialDraftItems());
      }
      return res;
    },
    initialState,
  );
  const [invoiceState, invoiceFormAction] = useActionState(
    async (prev: BillingActionResult, formData: FormData) => {
      setInvoiceNoticeDismissed(false);
      const res = await createStandaloneInvoiceAction(prev, formData);
      if (res.ok) {
        setInvoiceFields(makeInitialInvoiceFields());
      }
      return res;
    },
    initialState,
  );

  const overdueInvoices = useMemo(
    () => invoices.filter((inv) => inv.is_overdue),
    [invoices],
  );

  const totalsByCurrency = useMemo(() => {
    const map = new Map<
      string,
      { paid: number; outstanding: number; overdue: number }
    >();
    for (const inv of invoices) {
      if (inv.status === "VOID") continue;
      const entry = map.get(inv.currency) ?? {
        paid: 0,
        outstanding: 0,
        overdue: 0,
      };
      if (inv.status === "PAID") {
        entry.paid += inv.amount;
      } else if (inv.status === "SENT") {
        entry.outstanding += inv.amount;
        if (inv.is_overdue) entry.overdue += inv.amount;
      }
      map.set(inv.currency, entry);
    }
    return Array.from(map.entries());
  }, [invoices]);

  const filteredInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      if (invoiceFilter === "ALL") return true;
      if (invoiceFilter === "OVERDUE") return inv.is_overdue;
      return inv.status === invoiceFilter;
    });
  }, [invoices, invoiceFilter]);

  function runAction(fn: () => Promise<BillingActionResult>) {
    setFeedback(null);
    startTransition(async () => {
      const res = await fn();
      setFeedback(res);
    });
  }

  async function copyShareLink(proposal: ProposalOut) {
    const url = `${window.location.origin}/proposals/${proposal.public_token}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(proposal.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setCopiedId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Multi-currency summary strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <p className="text-xs font-medium text-muted-foreground">Proposals</p>
          <p className="mt-2 font-heading text-3xl font-bold text-foreground tabular-nums">
            {proposals.length}
          </p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            {proposals.filter((p) => p.status === "SENT").length} awaiting
            client · {proposals.filter((p) => p.status === "ACCEPTED").length}{" "}
            accepted
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium text-muted-foreground">
            Overdue Invoices
          </p>
          <p className="mt-2 font-heading text-3xl font-bold text-foreground tabular-nums">
            {overdueInvoices.length}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {overdueInvoices.length > 0
              ? "Past due date — follow up"
              : "No overdue invoices"}
          </p>
        </Card>
        <Card className="p-5 sm:col-span-2">
          <p className="text-xs font-medium text-muted-foreground">
            Collected vs. Outstanding (by Currency)
          </p>
          {totalsByCurrency.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">
              No billable invoices yet.
            </p>
          ) : (
            <div className="mt-2 flex flex-wrap gap-4">
              {totalsByCurrency.map(([curr, totals]) => (
                <div
                  key={curr}
                  className="rounded-xl border border-border bg-muted/25 px-3 py-2 text-xs tabular-nums"
                >
                  <p className="font-mono font-bold text-foreground">{curr}</p>
                  <p className="text-muted-foreground">
                    Paid:{" "}
                    <strong className="text-foreground">
                      {formatMoney(totals.paid, curr)}
                    </strong>
                  </p>
                  <p className="text-muted-foreground">
                    Due:{" "}
                    <strong className="text-secondary">
                      {formatMoney(totals.outstanding, curr)}
                    </strong>
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Tabs + Actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="tablist"
          aria-label="Billing sections"
          className="inline-flex gap-1 rounded-xl border border-border bg-card p-1 shadow-xs"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "proposals"}
            onClick={() => setActiveTab("proposals")}
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              activeTab === "proposals"
                ? "bg-foreground text-background shadow-xs"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            <IconFileDescription size={15} stroke={1.75} aria-hidden="true" />
            <span>Proposals ({proposals.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "invoices"}
            onClick={() => setActiveTab("invoices")}
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              activeTab === "invoices"
                ? "bg-foreground text-background shadow-xs"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            <IconReceipt size={15} stroke={1.75} aria-hidden="true" />
            <span>Invoices Ledger ({invoices.length})</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={clients.length === 0}
            onClick={() => setInvoiceModalOpen(true)}
          >
            <IconPlus size={15} stroke={2} aria-hidden="true" />
            <span>Standalone Invoice</span>
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setProposalModalOpen(true)}
          >
            <IconPlus size={15} stroke={2} aria-hidden="true" />
            <span>New Proposal</span>
          </Button>
        </div>
      </div>

      {feedback?.message && (
        <div
          role={feedback.ok ? "status" : "alert"}
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.ok
              ? "border-secondary/30 bg-secondary/10 text-foreground"
              : "border-destructive/30 bg-destructive/10 text-destructive"
          }`}
        >
          {feedback.message}
        </div>
      )}

      {/* TAB 1: Proposals */}
      {activeTab === "proposals" && (
        <div className="space-y-4">
          {proposals.length === 0 ? (
            <Card className="space-y-2 p-8 text-sm text-muted-foreground">
              <p className="font-medium text-foreground">No proposals yet</p>
              <p className="max-w-prose">
                Create a structured proposal with itemized deliverables, send a
                shareable link to your client for online acceptance, and convert
                accepted proposals into active projects &amp; milestones in one
                click.
              </p>
            </Card>
          ) : (
            <div className="space-y-4">
              {proposals.map((proposal) => (
                <Card key={proposal.id} className="space-y-4 p-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge tone={proposalTone(proposal.status)}>
                          {formatStatusLabel(proposal.status)}
                        </StatusBadge>
                        <span className="text-xs text-muted-foreground">
                          {proposal.client_name} · {proposal.client_email}
                        </span>
                        {proposal.valid_until && (
                          <span className="text-xs text-muted-foreground tabular-nums">
                            Valid until {proposal.valid_until}
                          </span>
                        )}
                      </div>
                      <h2 className="font-heading text-xl font-bold text-foreground">
                        {proposal.title}
                      </h2>
                      {proposal.summary && (
                        <p className="max-w-prose text-sm text-muted-foreground">
                          {proposal.summary}
                        </p>
                      )}
                      {proposal.accepted_by_name && (
                        <p className="text-xs font-medium text-secondary">
                          Accepted by {proposal.accepted_by_name}
                        </p>
                      )}
                    </div>

                    <div className="shrink-0 sm:text-end">
                      <p className="text-xs text-muted-foreground">Total</p>
                      <p className="font-heading text-2xl font-bold text-foreground tabular-nums">
                        {formatMoney(proposal.total_amount, proposal.currency)}
                      </p>
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {proposal.items.length} deliverable
                        {proposal.items.length === 1 ? "" : "s"}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => void copyShareLink(proposal)}
                      >
                        <IconCopy size={14} aria-hidden="true" />
                        <span>
                          {copiedId === proposal.id
                            ? "Link Copied"
                            : "Copy Client Link"}
                        </span>
                      </Button>
                      <Link
                        href={`/proposals/${proposal.public_token}`}
                        target="_blank"
                        className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground hover:bg-muted"
                      >
                        <span>Preview</span>
                        <IconExternalLink size={12} aria-hidden="true" />
                      </Link>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {proposal.status === "DRAFT" && (
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={pending}
                          onClick={() =>
                            runAction(() => sendProposalAction(proposal.id))
                          }
                        >
                          <IconSend size={14} aria-hidden="true" />
                          <span>Send to Client</span>
                        </Button>
                      )}
                      {!proposal.converted_project_id ? (
                        <Button
                          variant="primary"
                          size="sm"
                          disabled={pending}
                          onClick={() =>
                            runAction(() =>
                              convertProposalToProjectAction(proposal.id),
                            )
                          }
                        >
                          <IconFolderPlus size={14} aria-hidden="true" />
                          <span>Convert to Project</span>
                        </Button>
                      ) : (
                        <Link
                          href="/projects"
                          className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-primary/20 px-3 py-1 text-xs font-semibold text-foreground hover:bg-primary/30"
                        >
                          <IconCheck size={14} aria-hidden="true" />
                          <span>Converted to Project</span>
                        </Link>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={pending}
                        aria-label={`Delete proposal ${proposal.title}`}
                        onClick={() =>
                          runAction(() => deleteProposalAction(proposal.id))
                        }
                        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                      >
                        <IconTrash size={14} aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Invoices Ledger */}
      {activeTab === "invoices" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {(["ALL", "OVERDUE", "SENT", "DRAFT", "PAID"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setInvoiceFilter(f)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                  invoiceFilter === f
                    ? "border-foreground bg-foreground text-background"
                    : "border-border bg-card text-muted-foreground hover:text-foreground"
                }`}
              >
                {f === "ALL" ? `All (${invoices.length})` : formatStatusLabel(f)}
              </button>
            ))}
          </div>

          {filteredInvoices.length === 0 ? (
            <Card className="p-8 text-sm text-muted-foreground">
              No invoices match this filter.
            </Card>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-xs">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                  <tr>
                    <th className="px-5 py-3 font-medium">Invoice</th>
                    <th className="px-4 py-3 font-medium">Client / Project</th>
                    <th className="px-4 py-3 font-medium">Amount</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">Due</th>
                    <th className="px-4 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {filteredInvoices.map((inv) => (
                    <tr key={`${inv.source}-${inv.id}`} className="hover:bg-muted/20">
                      <td className="px-5 py-3.5">
                        <p className="font-mono text-xs font-semibold text-foreground">
                          {inv.invoice_number}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {inv.title}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <p className="font-medium text-foreground">
                          {inv.organization_name}
                        </p>
                        <p className="text-muted-foreground">
                          {inv.project_name || "Standalone / Retainer"}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs font-semibold text-foreground tabular-nums">
                        {formatMoney(inv.amount, inv.currency)}
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge
                          tone={invoiceTone(inv.status, inv.is_overdue)}
                        >
                          {inv.is_overdue
                            ? "OVERDUE"
                            : formatStatusLabel(inv.status)}
                        </StatusBadge>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-muted-foreground tabular-nums">
                        {inv.due_date || "—"}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {inv.invoice_sheet_path && (
                            <Link
                              href={inv.invoice_sheet_path}
                              className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground hover:bg-muted"
                            >
                              <span>Sheet</span>
                            </Link>
                          )}
                          {inv.source === "STANDALONE" &&
                            inv.status === "DRAFT" && (
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={pending}
                                onClick={() =>
                                  runAction(() =>
                                    updateStandaloneInvoiceStatusAction(
                                      inv.id,
                                      "SENT",
                                    ),
                                  )
                                }
                              >
                                <IconSend size={13} aria-hidden="true" />
                                <span>Mark Sent</span>
                              </Button>
                            )}
                          {inv.source === "STANDALONE" &&
                            inv.status !== "PAID" && (
                              <Button
                                variant="secondary"
                                size="sm"
                                disabled={pending}
                                onClick={() =>
                                  runAction(() =>
                                    updateStandaloneInvoiceStatusAction(
                                      inv.id,
                                      "PAID",
                                    ),
                                  )
                                }
                              >
                                <IconCheck size={13} aria-hidden="true" />
                                <span>Mark Paid</span>
                              </Button>
                            )}
                          {inv.source === "STANDALONE" && (
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={pending}
                              aria-label={`Delete invoice ${inv.invoice_number}`}
                              onClick={() =>
                                runAction(() =>
                                  deleteStandaloneInvoiceAction(inv.id),
                                )
                              }
                              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                            >
                              <IconTrash size={14} aria-hidden="true" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* New Proposal Modal */}
      <ModalDialog
        open={proposalModalOpen}
        onClose={() => {
          setProposalModalOpen(false);
          setProposalNoticeDismissed(true);
        }}
        title="New Client Proposal"
        description="Define scope and milestone deliverables. Converting an accepted proposal auto-creates the project and milestones."
      >
        <form action={proposalFormAction} className="space-y-4">
          <input
            type="hidden"
            name="items_json"
            value={JSON.stringify(
              draftItems.map((i) => ({
                title: i.title,
                description: i.description,
                amount: Number(i.amount || 0),
                due_date: i.due_date || null,
              })),
            )}
          />
          {!proposalNoticeDismissed && proposalState.message && (
            <div
              role={proposalState.ok ? "status" : "alert"}
              className={`rounded-xl border p-3 text-xs font-medium ${
                proposalState.ok
                  ? "border-secondary/30 bg-secondary/10 text-foreground"
                  : "border-destructive/30 bg-destructive/10 text-destructive"
              }`}
            >
              {proposalState.message}
            </div>
          )}
          <Input
            name="title"
            label="Proposal title"
            placeholder="e.g. KoboFlow Settlement Dashboard"
            value={proposalFields.title}
            onChange={(e) =>
              setProposalFields((p) => ({ ...p, title: e.currentTarget.value }))
            }
            required
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              name="client_name"
              label="Client name"
              value={proposalFields.client_name}
              onChange={(e) =>
                setProposalFields((p) => ({
                  ...p,
                  client_name: e.currentTarget.value,
                }))
              }
              required
            />
            <Input
              name="client_email"
              type="email"
              label="Client email"
              value={proposalFields.client_email}
              onChange={(e) =>
                setProposalFields((p) => ({
                  ...p,
                  client_email: e.currentTarget.value,
                }))
              }
              required
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="prop-org"
                className="text-sm font-medium text-foreground"
              >
                Client Org (optional)
              </label>
              <select
                id="prop-org"
                name="organization_id"
                value={proposalFields.organization_id}
                onChange={(e) =>
                  setProposalFields((p) => ({
                    ...p,
                    organization_id: e.currentTarget.value,
                  }))
                }
                className="form-control rounded-xl border border-input bg-background px-3 py-2.5 text-sm text-foreground"
              >
                <option value="">Create on convert</option>
                {clients.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="prop-curr"
                className="text-sm font-medium text-foreground"
              >
                Currency
              </label>
              <select
                id="prop-curr"
                name="currency"
                value={proposalFields.currency}
                onChange={(e) =>
                  setProposalFields((p) => ({
                    ...p,
                    currency: e.currentTarget.value,
                  }))
                }
                className="form-control rounded-xl border border-input bg-background px-3 py-2.5 text-sm text-foreground"
              >
                {currencies.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <Input
              name="valid_until"
              type="date"
              label="Valid until"
              value={proposalFields.valid_until}
              onChange={(e) =>
                setProposalFields((p) => ({
                  ...p,
                  valid_until: e.currentTarget.value,
                }))
              }
            />
          </div>
          <Textarea
            name="summary"
            label="Executive summary"
            rows={2}
            placeholder="High-level objective and delivery timeline."
            value={proposalFields.summary}
            onChange={(e) =>
              setProposalFields((p) => ({ ...p, summary: e.currentTarget.value }))
            }
          />
          <Textarea
            name="scope_markdown"
            label="Detailed scope & terms"
            rows={3}
            placeholder="Architecture, deliverables, and payment terms."
            value={proposalFields.scope_markdown}
            onChange={(e) =>
              setProposalFields((p) => ({
                ...p,
                scope_markdown: e.currentTarget.value,
              }))
            }
          />

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-foreground">
                Milestone Line Items
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setDraftItems((prev) => [
                    ...prev,
                    {
                      id: `item-${nextItemIdRef.current++}`,
                      title: "",
                      description: "",
                      amount: "0",
                      due_date: "",
                    },
                  ])
                }
              >
                <IconPlus size={13} aria-hidden="true" />
                <span>Add Item</span>
              </Button>
            </div>
            {draftItems.map((item, idx) => (
              <div
                key={item.id}
                className="grid grid-cols-1 gap-2 rounded-xl border border-border bg-muted/20 p-3 sm:grid-cols-12"
              >
                <input
                  type="text"
                  aria-label={`Line item ${idx + 1} title`}
                  placeholder="Deliverable title"
                  value={item.title}
                  onChange={(e) => {
                    const val = e.currentTarget.value;
                    setDraftItems((prev) =>
                      prev.map((row, i) =>
                        i === idx ? { ...row, title: val } : row,
                      ),
                    );
                  }}
                  className="rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs text-foreground sm:col-span-6"
                />
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  aria-label={`Line item ${idx + 1} amount`}
                  placeholder="Amount"
                  value={item.amount}
                  onChange={(e) => {
                    const val = e.currentTarget.value;
                    setDraftItems((prev) =>
                      prev.map((row, i) =>
                        i === idx ? { ...row, amount: val } : row,
                      ),
                    );
                  }}
                  className="rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs text-foreground sm:col-span-3"
                />
                <input
                  type="date"
                  aria-label={`Line item ${idx + 1} due date`}
                  value={item.due_date}
                  onChange={(e) => {
                    const val = e.currentTarget.value;
                    setDraftItems((prev) =>
                      prev.map((row, i) =>
                        i === idx ? { ...row, due_date: val } : row,
                      ),
                    );
                  }}
                  className="rounded-lg border border-input bg-background px-2 py-1.5 text-xs text-foreground sm:col-span-2"
                />
                <button
                  type="button"
                  aria-label={`Remove line item ${idx + 1}`}
                  onClick={() =>
                    setDraftItems((prev) =>
                      prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev,
                    )
                  }
                  className="inline-flex items-center justify-center rounded-lg text-destructive hover:bg-destructive/10 sm:col-span-1"
                >
                  <IconTrash size={14} aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setProposalModalOpen(false)}
            >
              Cancel
            </Button>
            <SubmitButton variant="primary" pendingLabel="Creating…">
              Create Draft Proposal
            </SubmitButton>
          </div>
        </form>
      </ModalDialog>

      {/* New Standalone Invoice Modal */}
      <ModalDialog
        open={invoiceModalOpen}
        onClose={() => {
          setInvoiceModalOpen(false);
          setInvoiceNoticeDismissed(true);
        }}
        title="New Standalone Invoice"
        description="Issue a retainer, maintenance, or ad-hoc invoice outside of project milestones."
      >
        <form action={invoiceFormAction} className="space-y-4">
          {!invoiceNoticeDismissed && invoiceState.message && (
            <div
              role={invoiceState.ok ? "status" : "alert"}
              className={`rounded-xl border p-3 text-xs font-medium ${
                invoiceState.ok
                  ? "border-secondary/30 bg-secondary/10 text-foreground"
                  : "border-destructive/30 bg-destructive/10 text-destructive"
              }`}
            >
              {invoiceState.message}
            </div>
          )}
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="inv-org"
              className="text-sm font-medium text-foreground"
            >
              Client Organization
            </label>
            <select
              id="inv-org"
              name="organization_id"
              value={invoiceFields.organization_id}
              onChange={(e) =>
                setInvoiceFields((p) => ({
                  ...p,
                  organization_id: e.currentTarget.value,
                }))
              }
              required
              className="form-control rounded-xl border border-input bg-background px-3 py-2.5 text-sm text-foreground"
            >
              {clients.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name} ({org.currency})
                </option>
              ))}
            </select>
          </div>
          <Input
            name="title"
            label="Invoice title"
            placeholder="e.g. Monthly Maintenance Retainer"
            value={invoiceFields.title}
            onChange={(e) =>
              setInvoiceFields((p) => ({ ...p, title: e.currentTarget.value }))
            }
            required
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Input
              name="amount"
              type="number"
              step="0.01"
              min="0.01"
              label="Amount"
              value={invoiceFields.amount}
              onChange={(e) =>
                setInvoiceFields((p) => ({ ...p, amount: e.currentTarget.value }))
              }
              required
            />
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="inv-curr"
                className="text-sm font-medium text-foreground"
              >
                Currency
              </label>
              <select
                id="inv-curr"
                name="currency"
                value={invoiceFields.currency}
                onChange={(e) =>
                  setInvoiceFields((p) => ({
                    ...p,
                    currency: e.currentTarget.value,
                  }))
                }
                className="form-control rounded-xl border border-input bg-background px-3 py-2.5 text-sm text-foreground"
              >
                {currencies.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="inv-status"
                className="text-sm font-medium text-foreground"
              >
                Status
              </label>
              <select
                id="inv-status"
                name="status"
                value={invoiceFields.status}
                onChange={(e) =>
                  setInvoiceFields((p) => ({
                    ...p,
                    status: e.currentTarget.value,
                  }))
                }
                className="form-control rounded-xl border border-input bg-background px-3 py-2.5 text-sm text-foreground"
              >
                <option value="DRAFT">Draft</option>
                <option value="SENT">Sent</option>
                <option value="PAID">Paid</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              name="due_date"
              type="date"
              label="Due date"
              value={invoiceFields.due_date}
              onChange={(e) =>
                setInvoiceFields((p) => ({
                  ...p,
                  due_date: e.currentTarget.value,
                }))
              }
            />
            <Input
              name="payment_url"
              type="url"
              label="Payment URL (optional)"
              placeholder="https://..."
              value={invoiceFields.payment_url}
              onChange={(e) =>
                setInvoiceFields((p) => ({
                  ...p,
                  payment_url: e.currentTarget.value,
                }))
              }
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setInvoiceModalOpen(false)}
            >
              Cancel
            </Button>
            <SubmitButton variant="primary" pendingLabel="Creating…">
              Create Invoice
            </SubmitButton>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
