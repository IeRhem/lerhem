import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Badge } from "@lerhem/ui";
import MarkdownArticle from "@/components/shared/MarkdownArticle";
import PageBreadcrumbs from "@/components/shared/PageBreadcrumbs";
import { getPublishedCaseStudy } from "@/lib/content";
import { serializeJsonLd } from "@/lib/jsonld";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const project = await getPublishedCaseStudy(slug);
  if (!project) {
    return { title: "Project not found" };
  }
  const images = project.cover_image_url
    ? [
        {
          url: project.cover_image_url,
          alt: project.cover_image_alt || project.title,
        },
      ]
    : undefined;

  return {
    title: project.title,
    description: project.summary,
    openGraph: {
      title: project.title,
      description: project.summary,
      type: "article",
      ...(images ? { images } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: project.title,
      description: project.summary,
      ...(images ? { images: images.map((i) => i.url) } : {}),
    },
  };
}

async function CaseStudyDetails({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const project = await getPublishedCaseStudy(slug);

  if (!project) notFound();

  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL || "https://lerhem.dev"
  ).replace(/\/$/, "");
  const jsonLd = serializeJsonLd({
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: project.title,
    description: project.summary,
    url: `${siteUrl}/projects/${project.slug}`,
    author: { "@type": "Person", name: "Rhema Joseph" },
    ...(project.published_at ? { datePublished: project.published_at } : {}),
    ...(project.cover_image_url ? { image: project.cover_image_url } : {}),
    ...(project.tech_stack.length > 0
      ? { keywords: project.tech_stack.join(", ") }
      : {}),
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
          { label: "Projects", href: "/projects" },
          { label: project.title, href: `/projects/${project.slug}` },
        ]}
      />

      <header className="mt-8 flex flex-col gap-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary">{project.category}</Badge>
          {project.tech_stack.map((tech) => (
            <Badge key={tech} variant="outline">
              {tech}
            </Badge>
          ))}
        </div>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <h1 className="font-heading text-4xl font-bold sm:text-6xl">
            {project.title}
          </h1>
          <div className="flex flex-wrap gap-3">
            {project.live_url && (
              <a
                href={project.live_url}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-xl bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
              >
                Visit live system
              </a>
            )}
            {project.repo_url && (
              <a
                href={project.repo_url}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-xl border border-border px-5 py-2.5 text-sm font-medium text-foreground hover:bg-muted"
              >
                Source repository
              </a>
            )}
          </div>
        </div>
        <p className="max-w-3xl text-xl text-muted-foreground">
          {project.summary}
        </p>
      </header>

      {project.cover_image_url && (
        <div className="relative mt-10 aspect-video overflow-hidden rounded-3xl bg-secondary/15">
          <Image
            src={project.cover_image_url}
            alt={project.cover_image_alt || project.title}
            fill
            priority
            sizes="(max-width: 1152px) 100vw, 1152px"
            className="object-cover"
          />
        </div>
      )}

      <section className="mx-auto mt-12 max-w-5xl">
        <MarkdownArticle markdown={project.body_markdown} />
      </section>

      <aside className="mx-auto mt-16 flex max-w-5xl flex-col gap-5 rounded-3xl border border-border bg-card p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <div className="space-y-1">
          <h2 className="font-heading text-2xl font-bold text-foreground">
            Have a similar system in mind?
          </h2>
          <p className="text-sm text-muted-foreground">
            Share your scope or architecture goals and let&apos;s map out a
            production build.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/contact"
            className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Get in touch
          </Link>
          <Link
            href="/projects"
            className="rounded-xl border border-border bg-background px-5 py-2.5 text-sm font-medium text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            All Projects
          </Link>
        </div>
      </aside>
    </>
  );
}

export default function ProjectDetailsPage(
  props: PageProps<"/projects/[slug]">,
) {
  return (
    <main className="mx-auto w-full max-w-6xl px-6 pt-32 pb-16 text-foreground sm:px-10">
      <Suspense
        fallback={
          <div>
            <PageBreadcrumbs
              items={[
                { label: "Home", href: "/" },
                { label: "Projects", href: "/projects" },
              ]}
            />
            <p className="mt-10 text-lg text-muted-foreground">
              Loading case study…
            </p>
          </div>
        }
      >
        <CaseStudyDetails params={props.params} />
      </Suspense>
    </main>
  );
}
