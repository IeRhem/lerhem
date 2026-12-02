import {
  getPublishedCaseStudies,
  getPublishedJournalEntries,
} from "@/lib/content";

const siteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://lerhem.dev"
).replace(/\/$/, "");

function escapeXml(raw: string): string {
  return raw
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export async function GET() {
  const [journalEntries, caseStudies] = await Promise.all([
    getPublishedJournalEntries(),
    getPublishedCaseStudies(),
  ]);

  const combined = [
    ...journalEntries.map((entry) => ({
      title: entry.title,
      link: `${siteUrl}/journal/${entry.slug}`,
      description: entry.excerpt,
      pubDate: entry.published_at ? new Date(entry.published_at) : new Date(0),
      category: "Journal",
    })),
    ...caseStudies.map((cs) => ({
      title: cs.title,
      link: `${siteUrl}/projects/${cs.slug}`,
      description: cs.summary,
      pubDate: cs.published_at ? new Date(cs.published_at) : new Date(0),
      category: cs.category || "Case Study",
    })),
  ].sort((a, b) => b.pubDate.getTime() - a.pubDate.getTime());

  const itemsXml = combined
    .map(
      (item) => `    <item>
      <title>${escapeXml(item.title)}</title>
      <link>${escapeXml(item.link)}</link>
      <guid isPermaLink="true">${escapeXml(item.link)}</guid>
      <description>${escapeXml(item.description)}</description>
      <category>${escapeXml(item.category)}</category>
      <pubDate>${item.pubDate.toUTCString()}</pubDate>
    </item>`,
    )
    .join("\n");

  const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>leRhem — Engineering Case Studies &amp; Journal</title>
    <link>${escapeXml(siteUrl)}</link>
    <description>Production software engineering case studies and technical notes by Rhema Joseph (leRhem).</description>
    <language>en</language>
    <atom:link href="${escapeXml(`${siteUrl}/feed.xml`)}" rel="self" type="application/rss+xml" />
${itemsXml}
  </channel>
</rss>`;

  return new Response(rss, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
