import type { Metadata } from "next";
import ProjectsFilterableGrid from "@/components/sections/ProjectsFilterableGrid";
import ContactFooter from "@/components/shared/ContactFooter";
import PageBreadcrumbs from "@/components/shared/PageBreadcrumbs";
import { getPublishedCaseStudies } from "@/lib/content";

export const metadata: Metadata = {
  title: "Projects",
  description:
    "Selected production systems and case studies built by Rhema Joseph.",
};

export default async function ProjectsIndexPage() {
  const caseStudies = await getPublishedCaseStudies();
  const projects = caseStudies.map((cs) => ({
    id: cs.id,
    slug: cs.slug,
    title: cs.title,
    description: cs.summary,
    category: cs.category,
    image: cs.cover_image_url || undefined,
    imageAlt: cs.cover_image_alt || cs.title,
    techStack: cs.tech_stack ?? [],
  }));

  return (
    <div className="overflow-x-clip">
      <main className="mx-auto flex min-h-screen w-full max-w-7xl flex-col gap-12 px-6 pt-32 pb-0 sm:px-10">
        <header className="max-w-3xl">
          <PageBreadcrumbs
            items={[
              { label: "Home", href: "/" },
              { label: "Projects", href: "/projects" },
            ]}
          />
          <h1 className="mt-4 font-heading text-5xl font-bold text-foreground sm:text-6xl">
            Selected Projects
          </h1>
          <p className="mt-4 text-xl text-muted-foreground">
            Production web platforms, payment flows, and custom operational tools.
          </p>
        </header>

        {projects.length > 0 ? (
          <ProjectsFilterableGrid projects={projects} />
        ) : (
          <p className="rounded-2xl border border-border bg-card p-8 text-lg text-muted-foreground">
            Case study writeups are currently being prepared for publication. Need
            a walkthrough of recent client builds? Reach out directly below.
          </p>
        )}

        <ContactFooter />
      </main>
    </div>
  );
}
