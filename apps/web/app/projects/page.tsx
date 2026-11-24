import type { Metadata } from "next";
import ProjectCards from "@/components/sections/ProjectCards";
import ContactFooter from "@/components/sections/ContactFooter";
import { getPublishedCaseStudies } from "@/lib/content";

export const metadata: Metadata = {
  title: "Projects — leRhem",
  description: "Selected production systems and case studies built by Rhema Joseph.",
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
  }));

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col gap-12 px-6 pt-32 pb-16 sm:px-10">
      <header className="max-w-3xl">
        <p className="text-sm font-medium tracking-wider text-secondary uppercase">
          Case Studies
        </p>
        <h1 className="mt-2 font-heading text-5xl font-bold text-foreground sm:text-6xl">
          Selected Projects
        </h1>
        <p className="mt-4 text-xl text-muted-foreground">
          Production web platforms, payment flows, and custom operational tools.
        </p>
      </header>

      {projects.length > 0 ? (
        <ProjectCards projects={projects} />
      ) : (
        <p className="rounded-2xl border border-border bg-card p-8 text-lg text-muted-foreground">
          Case study writeups are currently being prepared for publication. Need
          a walkthrough of recent client builds? Reach out directly below.
        </p>
      )}

      <ContactFooter />
    </main>
  );
}
