import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Badge } from "@lerhem/ui";
import MarkdownArticle from "@/components/shared/MarkdownArticle";
import { getPublishedJournalEntry } from "@/lib/content";

async function JournalEntryContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const entry = await getPublishedJournalEntry(slug);

  if (!entry) notFound();

  return (
    <article className="mt-12">
      <header className="max-w-3xl space-y-4">
        <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
          {entry.published_at && (
            <time dateTime={entry.published_at}>
              {new Date(entry.published_at).toLocaleDateString("en-GB", {
                day: "numeric",
                month: "long",
                year: "numeric",
                timeZone: "UTC",
              })}
            </time>
          )}
          <span>&bull;</span>
          <span>{entry.reading_time_minutes} min read</span>
        </div>
        <h1 className="font-heading text-4xl font-bold text-foreground sm:text-5xl">
          {entry.title}
        </h1>
        <p className="text-xl text-muted-foreground">{entry.excerpt}</p>
        {entry.tags.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {entry.tags.map((tag) => (
              <Badge key={tag} variant="outline">
                {tag}
              </Badge>
            ))}
          </div>
        )}
      </header>

      {entry.cover_image_url && (
        <div className="relative mt-10 aspect-video overflow-hidden rounded-3xl bg-secondary/15">
          <Image
            src={entry.cover_image_url}
            alt={entry.cover_image_alt || entry.title}
            fill
            priority
            sizes="(max-width: 896px) 100vw, 896px"
            className="object-cover"
          />
        </div>
      )}

      <div className="mt-12 max-w-3xl">
        <MarkdownArticle markdown={entry.body_markdown} />
      </div>
    </article>
  );
}

export default function JournalEntryPage(
  props: PageProps<"/journal/[slug]">,
) {
  return (
    <main className="mx-auto mt-10 w-full max-w-4xl px-6 py-16 text-foreground sm:px-10">
      <Link
        href="/journal"
        className="inline-flex rounded-lg border border-border px-5 py-2 text-sm text-muted-foreground transition-colors hover:border-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
      >
        Back to journal
      </Link>
      <Suspense
        fallback={
          <p className="mt-12 text-lg text-muted-foreground">
            Loading article…
          </p>
        }
      >
        <JournalEntryContent params={props.params} />
      </Suspense>
    </main>
  );
}
