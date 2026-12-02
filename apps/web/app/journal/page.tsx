import type { Metadata } from "next";
import JournalFilterableGrid from "@/components/sections/JournalFilterableGrid";
import ContactFooter from "@/components/shared/ContactFooter";
import PageBreadcrumbs from "@/components/shared/PageBreadcrumbs";
import { getPublishedJournalEntries } from "@/lib/content";

export const metadata: Metadata = {
  title: "Journal",
  description:
    "Notes on backend reliability, accessible UI architecture, and shipping software.",
};

export default async function JournalIndexPage() {
  const entriesList = await getPublishedJournalEntries();
  const entries = entriesList.map((entry) => ({
    id: entry.id,
    title: entry.title,
    date: entry.published_at || new Date(0).toISOString(),
    image: entry.cover_image_url || undefined,
    imageAlt: entry.cover_image_alt || entry.title,
    href: `/journal/${entry.slug}`,
    tags: entry.tags ?? [],
  }));

  return (
    <div className="overflow-x-clip">
      <main className="mx-auto flex min-h-screen w-full max-w-7xl flex-col gap-12 px-6 pt-32 pb-0 sm:px-10">
        <header className="max-w-3xl">
          <PageBreadcrumbs
            items={[
              { label: "Home", href: "/" },
              { label: "Journal", href: "/journal" },
            ]}
          />
          <h1 className="mt-4 font-heading text-5xl font-bold text-foreground sm:text-6xl">
            Journal
          </h1>
          <p className="mt-4 text-xl text-muted-foreground">
            Field notes from building full-stack products, payment integrations,
            and hand-crafted interfaces.
          </p>
        </header>

        {entries.length > 0 ? (
          <JournalFilterableGrid entries={entries} />
        ) : (
          <p className="rounded-2xl border border-border bg-card p-8 text-lg text-muted-foreground">
            New articles are on the way.
          </p>
        )}

        <ContactFooter />
      </main>
    </div>
  );
}
