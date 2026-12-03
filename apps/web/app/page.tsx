import GradientASCII from "@/components/ui/GradientASCII";
import ProjectCards from "@/components/sections/ProjectCards";
import { ServiceCards } from "@/components/web/ServiceCard";
import TechStackLoop from "@/components/sections/TechStackLoop";
import ScrollReveal from "@/components/sections/ScrollReveal";
import AboutSection from "@/components/sections/AboutSection";
import JournalSection from "@/components/sections/JournalSection";

import {
  getPublicSiteSettings,
  getPublishedCaseStudies,
  getPublishedJournalEntries,
  getPublishedTestimonials,
} from "@/lib/content";
import ContactFooter from "@/components/shared/ContactFooter";
import { serializeJsonLd } from "@/lib/jsonld";

const availabilityCopy: Record<string, string> = {
  AVAILABLE: "Available for new projects",
  LIMITED: "Limited availability",
  BOOKED: "Currently booked",
};

export default async function Home() {
  const [caseStudies, journalList, testimonials, siteSettings] =
    await Promise.all([
      getPublishedCaseStudies(),
      getPublishedJournalEntries(),
      getPublishedTestimonials(),
      getPublicSiteSettings(),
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

  const personJsonLd = serializeJsonLd({
    "@context": "https://schema.org",
    "@type": "Person",
    name: "Rhema Joseph",
    alternateName: "leRhem",
    jobTitle: "Full-Stack Software Engineer",
    url: (process.env.NEXT_PUBLIC_SITE_URL || "https://lerhem.dev").replace(
      /\/$/,
      "",
    ),
    sameAs: ["https://github.com/IeRhem"],
  });

  return (
    <ScrollReveal className="relative isolate flex min-h-screen flex-col gap-10 overflow-x-clip bg-background px-6 pt-24 pb-0 sm:px-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: personJsonLd }}
      />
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
            <span>{siteSettings.location || "Taraba, Nigeria"}</span>
          </div>
          <div data-reveal className="flex items-center gap-2">
            <div
              aria-hidden="true"
              className={`size-2 rounded-full ${
                siteSettings.availability_status === "AVAILABLE"
                  ? "bg-primary"
                  : siteSettings.availability_status === "LIMITED"
                    ? "bg-secondary"
                    : "bg-muted-foreground"
              }`}
            />
            <span>
              {siteSettings.availability_note.trim() ||
                availabilityCopy[siteSettings.availability_status] ||
                "Available for new projects"}
            </span>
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
          <h2 data-reveal id="selected-projects-heading" className="section-heading">
            Selected Projects
          </h2>
          <div className="mt-10">
            <ProjectCards projects={projects} />
          </div>
        </section>
      )}

      <AboutSection />

      {testimonials.length > 0 && (
        <section
          id="testimonials"
          aria-labelledby="testimonials-heading"
          className="mt-20"
        >
          <h2 data-reveal id="testimonials-heading" className="section-heading">
            Client Notes
          </h2>
          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {testimonials.map((item) => (
              <figure
                key={item.id}
                data-reveal
                className="flex flex-col justify-between gap-6 rounded-2xl border border-border bg-card p-6 text-foreground shadow-xs"
              >
                <blockquote className="text-base leading-relaxed text-foreground/90">
                  &ldquo;{item.quote}&rdquo;
                </blockquote>
                <figcaption className="border-t border-border pt-4 text-sm">
                  <p className="font-heading font-semibold text-foreground">
                    {item.author_name}
                  </p>
                  {(item.author_role || item.company || item.project_name) && (
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {[item.author_role, item.company, item.project_name]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  )}
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      <JournalSection entries={journalEntries} />
      <ContactFooter />
    </ScrollReveal>
  );
}
