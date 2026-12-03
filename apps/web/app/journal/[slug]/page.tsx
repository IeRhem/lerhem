import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Badge } from "@lerhem/ui";
import MarkdownArticle from "@/components/shared/MarkdownArticle";
import PageBreadcrumbs from "@/components/shared/PageBreadcrumbs";
import { getPublishedJournalEntry } from "@/lib/content";
import { serializeJsonLd } from "@/lib/jsonld";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const entry = await getPublishedJournalEntry(slug);
  if (!entry) {
    return { title: "Article not found" };
  }
  const images = entry.cover_image_url
    ? [
        {
          url: entry.cover_image_url,
          alt: entry.cover_image_alt || entry.title,
        },
      ]
    : undefined;

  return {
    title: entry.title,
    description: entry.excerpt,
    openGraph: {
      title: entry.title,
      description: entry.excerpt,
      type: "article",
      publishedTime: entry.published_at ?? undefined,
      tags: entry.tags,
      ...(images ? { images } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: entry.title,
      description: entry.excerpt,
      ...(images ? { images: images.map((i) => i.url) } : {}),
    },
  };
}

async function JournalEntryContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const entry = await getPublishedJournalEntry(slug);

  if (!entry) notFound();

  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL || "https://lerhem.dev"
  ).replace(/\/$/, "");
  const jsonLd = serializeJsonLd({
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: entry.title,
    description: entry.excerpt,
    url: `${siteUrl}/journal/${entry.slug}`,
    author: { "@type": "Person", name: "Rhema Joseph" },
    ...(entry.published_at ? { datePublished: entry.published_at } : {}),
    ...(entry.cover_image_url ? { image: entry.cover_image_url } : {}),
    ...(entry.tags.length > 0 ? { keywords: entry.tags.join(", ") } : {}),
  });

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd }}
      />
      <PageBreadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Journal", href: "/journal" },
          { label: entry.title, href: `/journal/${entry.slug}` },
        ]}
      />

      <article className="mt-8">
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

      <nav
        aria-label="Article navigation"
        className="mt-14 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-8"
      >
        <Link
          href="/journal"
          className="rounded-xl border border-border bg-card px-4 py-2 text-sm font-medium text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          More articles
        </Link>
        <Link
          href="/contact"
          className="rounded-xl bg-foreground px-4 py-2 text-sm font-semibold text-background hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Discuss a project
        </Link>
      </nav>
    </>
  );
}

export default function JournalEntryPage(
  props: PageProps<"/journal/[slug]">,
) {
  return (
    <main className="mx-auto w-full max-w-4xl px-6 pt-32 pb-16 text-foreground sm:px-10">
      <Suspense
        fallback={
          <div>
            <PageBreadcrumbs
              items={[
                { label: "Home", href: "/" },
                { label: "Journal", href: "/journal" },
              ]}
            />
            <p className="mt-10 text-lg text-muted-foreground">
              Loading article…
            </p>
          </div>
        }
      >
        <JournalEntryContent params={props.params} />
      </Suspense>
    </main>
  );
}
