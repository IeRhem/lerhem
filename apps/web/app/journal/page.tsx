import type { Metadata } from "next";
import JournalCards from "@/components/sections/JournalCards";
import ContactFooter from "@/components/sections/ContactFooter";
import { getPublishedJournalEntries } from "@/lib/content";

export const metadata: Metadata = {
  title: "Journal — leRhem",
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
  }));

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-12 px-6 pt-32 pb-16 sm:px-10">
      <header className="max-w-3xl">
        <p className="text-sm font-medium tracking-wider text-secondary uppercase">
          Writing
        </p>
        <h1 className="mt-2 font-heading text-5xl font-bold text-foreground sm:text-6xl">
          Journal
        </h1>
        <p className="mt-4 text-xl text-muted-foreground">
          Field notes from building full-stack products, payment integrations,
          and hand-crafted interfaces.
        </p>
      </header>

      {entries.length > 0 ? (
        <JournalCards entries={entries} />
      ) : (
        <p className="rounded-2xl border border-border bg-card p-8 text-lg text-muted-foreground">
          New articles are on the way.
        </p>
      )}

      <ContactFooter />
    </main>
  );
}
