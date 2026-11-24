import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Badge } from "@lerhem/ui";
import MarkdownArticle from "@/components/shared/MarkdownArticle";
import { getPublishedCaseStudy } from "@/lib/content";

async function CaseStudyDetails({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const project = await getPublishedCaseStudy(slug);

  if (!project) notFound();

  return (
    <>
      <header className="mt-12 flex flex-col gap-6">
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

      <section className="mx-auto mt-12 max-w-3xl">
        <MarkdownArticle markdown={project.body_markdown} />
      </section>
    </>
  );
}

export default function ProjectDetailsPage(
  props: PageProps<"/projects/[slug]">,
) {
  return (
    <main className="mx-auto mt-10 w-full max-w-6xl px-6 py-16 text-foreground sm:px-10">
      <Link
        href="/projects"
        className="inline-flex rounded-lg border border-border px-5 py-2 text-sm text-muted-foreground transition-colors hover:border-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
      >
        Back to projects
      </Link>
      <Suspense
        fallback={
          <p className="mt-12 text-lg text-muted-foreground">
            Loading case study…
          </p>
        }
      >
        <CaseStudyDetails params={props.params} />
      </Suspense>
    </main>
  );
}
