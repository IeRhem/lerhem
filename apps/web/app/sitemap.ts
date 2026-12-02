import type { MetadataRoute } from "next";
import {
  getPublishedCaseStudies,
  getPublishedJournalEntries,
} from "@/lib/content";

const siteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://lerhem.dev"
).replace(/\/$/, "");

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [projects, entries] = await Promise.all([
    getPublishedCaseStudies(),
    getPublishedJournalEntries(),
  ]);

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: siteUrl, changeFrequency: "weekly", priority: 1 },
    { url: `${siteUrl}/projects`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${siteUrl}/services`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${siteUrl}/journal`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${siteUrl}/contact`, changeFrequency: "monthly", priority: 0.7 },
  ];

  const projectRoutes: MetadataRoute.Sitemap = projects.map((cs) => ({
    url: `${siteUrl}/projects/${cs.slug}`,
    lastModified: cs.published_at ? new Date(cs.published_at) : undefined,
    changeFrequency: "monthly",
    priority: 0.85,
  }));

  const journalRoutes: MetadataRoute.Sitemap = entries.map((entry) => ({
    url: `${siteUrl}/journal/${entry.slug}`,
    lastModified: entry.published_at ? new Date(entry.published_at) : undefined,
    changeFrequency: "monthly",
    priority: 0.8,
  }));

  return [...staticRoutes, ...projectRoutes, ...journalRoutes];
}
