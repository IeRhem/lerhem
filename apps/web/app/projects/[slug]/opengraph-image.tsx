import { getPublishedCaseStudy } from "@/lib/content";
import { OG_CONTENT_TYPE, OG_SIZE, renderOgCard } from "@/lib/og";

export const alt = "Case Study | leRhem";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default async function Image({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const project = await getPublishedCaseStudy(slug);

  if (!project) {
    return renderOgCard({
      eyebrow: "Case Study",
      title: "Selected Engineering Work",
      description:
        "Production architecture, system design decisions, and measurable delivery outcomes.",
      footerRight: "lerhem.dev/projects",
    });
  }

  return renderOgCard({
    eyebrow: project.category || "Case Study",
    title: project.title,
    description: project.summary,
    tags: project.tech_stack,
    footerRight: "lerhem.dev/projects",
  });
}
