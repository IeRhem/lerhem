import type { Metadata } from "next";
import { Suspense } from "react";
import { createApiClient } from "@lerhem/api-client";
import { requireAdminSession } from "@/lib/session";
import BillingManagerClient from "./BillingManagerClient";

export const metadata: Metadata = {
  title: "Proposals & Billing | leRhem Portal",
};

async function BillingData({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const [{ accessToken }, params] = await Promise.all([
    requireAdminSession(),
    searchParams,
  ]);
  const api = createApiClient({ accessToken });
  const [proposals, invoices, clients] = await Promise.all([
    api.adminListProposals(),
    api.adminListBillingInvoices(),
    api.listClients(),
  ]);

  return (
    <BillingManagerClient
      proposals={proposals}
      invoices={invoices}
      clients={clients}
      initialTab={params.tab === "invoices" ? "invoices" : "proposals"}
    />
  );
}

export default function BillingPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Proposals &amp; Billing
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Draft client proposals with online sign-off, convert accepted scopes
          into projects, and track milestone and retainer invoices.
        </p>
      </header>
      <Suspense
        fallback={
          <div
            role="status"
            aria-busy="true"
            className="h-40 animate-pulse rounded-2xl border border-border bg-card"
          />
        }
      >
        <BillingData searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
