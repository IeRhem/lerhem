import GradientASCII from "@/components/ui/GradientASCII";
import ProjectCards from "@/components/sections/ProjectCards";
import { ServiceCards } from "@/components/web/ServiceCard";
import TechStackLoop from "@/components/sections/TechStackLoop";
import ScrollReveal from "@/components/sections/ScrollReveal";
import AboutSection from "@/components/sections/AboutSection";
import JournalSection from "@/components/sections/JournalSection";
import ContactFooter from "@/components/sections/ContactFooter";
import {
  getPublishedCaseStudies,
  getPublishedJournalEntries,
} from "@/lib/content";

export default async function Home() {
  const [caseStudies, journalList] = await Promise.all([
    getPublishedCaseStudies(),
    getPublishedJournalEntries(),
  ]);

  const projects = caseStudies.map((cs) => ({
    id: cs.id,
    slug: cs.slug,
    title: cs.title,
    description: cs.summary,
    category: cs.category,
    image: cs.cover_image_url || undefined,
    imageAlt: cs.cover_image_alt || cs.title,
  }));

  const journalEntries = journalList.map((entry) => ({
    id: entry.id,
    title: entry.title,
    date: entry.published_at || new Date(0).toISOString(),
    image: entry.cover_image_url || undefined,
    imageAlt: entry.cover_image_alt || entry.title,
    href: `/journal/${entry.slug}`,
  }));

  return (
    <ScrollReveal className="relative isolate flex min-h-screen flex-col gap-10 bg-background px-6 pt-24 pb-0 sm:px-10">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-dvh"
      >
        <GradientASCII shape="horizon" cellSize={18} density={0.8} />
      </div>

      <section className="relative flex flex-col text-foreground">
        <p
          data-reveal
          className="mt-6 max-w-2xl font-heading text-3xl font-medium lg:mt-40"
        >
          For startups and established businesses alike: I turn messy
          requirements into systems that run in production. Hand me an idea;
          I’ll give it life
        </p>
        <div className="mt-5 flex flex-col gap-3 text-lg font-light lg:flex-row lg:items-center">
          <div data-reveal className="flex items-center gap-2">
            <div
              aria-hidden="true"
              className="size-2 rounded-full bg-foreground"
            />
            <span>Freelance Developer</span>
          </div>
          <div data-reveal className="flex items-center gap-2">
            <div
              aria-hidden="true"
              className="size-2 rounded-full bg-foreground"
            />
            <span>Taraba, Nigeria 🇳🇬</span>
          </div>
        </div>
        <h1
          data-reveal
          className="mt-40 text-right font-bitcount text-8xl leading-none text-secondary lg:text-[12rem]"
        >
          leRhem
        </h1>
      </section>

      <section className="mt-20">
        <h2 data-reveal id="services-heading" className="section-heading">
          Services
        </h2>
        <div className="mt-10">
          <ServiceCards />
        </div>
      </section>

      <div data-reveal className="relative mt-8 w-full">
        <TechStackLoop className="w-full" />
      </div>

      {projects.length > 0 && (
        <section id="selected-projects" className="mt-20">
          <h2 data-reveal id="heading" className="section-heading">
            Selected Projects
          </h2>
          <div className="mt-10">
            <ProjectCards projects={projects} />
          </div>
        </section>
      )}

      <AboutSection />
      <JournalSection entries={journalEntries} />
      <ContactFooter />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-1 h-svw"
      >
        <GradientASCII
          shape="horizon"
          cellSize={18}
          density={0.8}
          className="scale-y-[-1]"
        />
      </div>
    </ScrollReveal>
  );
}
