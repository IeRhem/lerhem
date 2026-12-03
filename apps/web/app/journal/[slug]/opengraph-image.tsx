import { getPublishedJournalEntry } from "@/lib/content";
import { OG_CONTENT_TYPE, OG_SIZE, renderOgCard } from "@/lib/og";

export const alt = "Engineering Journal | leRhem";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default async function Image({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const entry = await getPublishedJournalEntry(slug);

  if (!entry) {
    return renderOgCard({
      eyebrow: "Engineering Journal",
      title: "Notes from Production",
      description:
        "Practical lessons on API architecture, background workers, and reliable product engineering.",
      footerRight: "lerhem.dev/journal",
    });
  }

  return renderOgCard({
    eyebrow: `Journal · ${entry.reading_time_minutes} min read`,
    title: entry.title,
    description: entry.excerpt,
    tags: entry.tags,
    footerRight: "lerhem.dev/journal",
  });
}
