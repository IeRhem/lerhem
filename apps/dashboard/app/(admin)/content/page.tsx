import type { Metadata } from "next";
import { Suspense } from "react";
import { createApiClient } from "@lerhem/api-client";
import { TablePageSkeleton } from "@/components/AdminSkeletons";
import { requireAdminSession } from "@/lib/session";
import ContentManagerClient, { type ContentTab } from "./ContentManagerClient";

export const metadata: Metadata = {
  title: "Content Studio | leRhem Portal",
};

async function ContentData({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const [{ accessToken }, resolvedParams] = await Promise.all([
    requireAdminSession(),
    searchParams,
  ]);
  const api = createApiClient({ accessToken });
  const [caseStudies, journalEntries, testimonials, settings] =
    await Promise.all([
      api.adminListCaseStudies(),
      api.adminListJournalEntries(),
      api.adminListTestimonials(),
      api.adminGetSiteSettings(),
    ]);

  const initialTab: ContentTab =
    resolvedParams.tab === "contact"
      ? "contact"
      : resolvedParams.tab === "journal"
        ? "journal"
        : resolvedParams.tab === "testimonials"
          ? "testimonials"
          : "case-studies";

  return (
    <div className="space-y-8">
      <header>
        <h1 className="font-heading text-3xl font-bold tracking-tight text-foreground">
          Portfolio &amp; Journal CMS
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Publish case studies, journal articles, client testimonials, and
          public contact channels on lerhem.dev.
        </p>
      </header>
      <ContentManagerClient
        key={initialTab}
        caseStudies={caseStudies}
        journalEntries={journalEntries}
        testimonials={testimonials}
        settings={settings}
        initialTab={initialTab}
      />
    </div>
  );
}

export default function AdminContentPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  return (
    <Suspense fallback={<TablePageSkeleton label="Loading content studio" />}>
      <ContentData searchParams={searchParams} />
    </Suspense>
  );
}
