import type { Metadata } from "next";
import { Suspense } from "react";
import { createApiClient } from "@lerhem/api-client";
import { TablePageSkeleton } from "@/components/AdminSkeletons";
import { requireAdminSession } from "@/lib/session";
import ContentManagerClient from "./ContentManagerClient";

export const metadata: Metadata = {
  title: "Content Studio | leRhem Portal",
};

async function ContentData() {
  const { accessToken } = await requireAdminSession();
  const api = createApiClient({ accessToken });
  const [caseStudies, journalEntries] = await Promise.all([
    api.adminListCaseStudies(),
    api.adminListJournalEntries(),
  ]);

  return (
    <div className="space-y-8">
      <header>
        <h1 className="font-heading text-3xl font-bold tracking-tight text-foreground">
          Portfolio &amp; Journal CMS
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Publish case studies and technical articles directly to lerhem.dev.
        </p>
      </header>
      <ContentManagerClient
        caseStudies={caseStudies}
        journalEntries={journalEntries}
      />
    </div>
  );
}

export default function AdminContentPage() {
  return (
    <Suspense fallback={<TablePageSkeleton label="Loading content studio" />}>
      <ContentData />
    </Suspense>
  );
}
