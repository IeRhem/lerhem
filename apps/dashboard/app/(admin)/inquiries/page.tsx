import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { IconInbox, IconSettings } from "@tabler/icons-react";
import { createApiClient } from "@lerhem/api-client";
import { Card } from "@lerhem/ui";
import { TablePageSkeleton } from "@/components/AdminSkeletons";
import { requireAdminSession } from "@/lib/session";
import InquiriesClient from "./InquiriesClient";

export const metadata: Metadata = {
  title: "Project Inquiries | leRhem Portal",
};

async function InquiriesContent({
  searchParams,
}: {
  searchParams: Promise<{ selected?: string }>;
}) {
  const [{ accessToken }, resolved] = await Promise.all([
    requireAdminSession(),
    searchParams,
  ]);
  const inquiries = await createApiClient({ accessToken }).listInquiries();
  const initialSelectedId =
    typeof resolved.selected === "string" ? resolved.selected.trim() : undefined;

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-heading text-3xl font-bold tracking-tight text-foreground">
            Project Inquiries
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Leads captured from the public contact page on lerhem.dev.
          </p>
        </div>
        <Link
          href="/content?tab=contact"
          className="inline-flex min-h-10 w-fit shrink-0 items-center gap-2 rounded-xl border border-border bg-card px-4 py-2 text-sm font-medium text-foreground shadow-xs transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <IconSettings size={16} stroke={1.75} aria-hidden="true" />
          <span>Contact Settings</span>
        </Link>
      </header>

      {inquiries.length === 0 ? (
        <Card className="space-y-3 p-8 text-sm text-muted-foreground">
          <span className="flex size-10 items-center justify-center rounded-xl bg-muted text-foreground">
            <IconInbox size={18} stroke={1.75} aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <p className="font-medium text-foreground">No inquiries yet</p>
            <p>
              Submissions from lerhem.dev/contact land here instantly with
              direct WhatsApp follow-up links.
            </p>
          </div>
        </Card>
      ) : (
        <InquiriesClient
          inquiries={inquiries}
          initialSelectedId={initialSelectedId}
        />
      )}
    </div>
  );
}

export default function InquiriesPage({
  searchParams,
}: {
  searchParams: Promise<{ selected?: string }>;
}) {
  return (
    <Suspense fallback={<TablePageSkeleton label="Loading inquiries" />}>
      <InquiriesContent searchParams={searchParams} />
    </Suspense>
  );
}
