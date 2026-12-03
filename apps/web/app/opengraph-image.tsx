import { getPublicSiteSettings } from "@/lib/content";
import { OG_CONTENT_TYPE, OG_SIZE, renderOgCard } from "@/lib/og";

export const alt = "leRhem — Full-Stack Engineer";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

const availabilityLabels: Record<string, string> = {
  AVAILABLE: "Available for new projects",
  LIMITED: "Limited availability",
  BOOKED: "Currently booked",
};

export default async function Image() {
  const settings = await getPublicSiteSettings();
  const availability =
    settings.availability_note.trim() ||
    availabilityLabels[settings.availability_status] ||
    "Available for new projects";

  return renderOgCard({
    eyebrow: availability,
    title: "Systems that hold up in production.",
    description:
      "Rhema Joseph (leRhem) — full-stack software engineer building reliable APIs, client platforms, and modern web systems.",
    tags: ["Next.js", "Django", "TypeScript", "Cloud Architecture"],
    footerRight: settings.location || "lerhem.dev",
  });
}
