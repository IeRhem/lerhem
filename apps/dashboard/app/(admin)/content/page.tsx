import { Suspense } from "react";
import { createApiClient } from "@lerhem/api-client";
import { requireAdminSession } from "@/lib/session";
import ContentManagerClient from "./ContentManagerClient";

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
        <p className="text-xs font-semibold tracking-wider text-secondary uppercase">
          Content Management
        </p>
        <h1 className="mt-1 font-heading text-3xl font-bold text-foreground">
          Portfolio & Journal CMS
        </h1>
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
    <Suspense
      fallback={
        <p className="text-sm text-muted-foreground">Loading content studio…</p>
      }
    >
      <ContentData />
    </Suspense>
  );
}
