import {
  IconArrowUpRight,
  IconBrandWhatsapp,
  IconCalendarEvent,
  IconMail,
  IconMapPin,
} from "@tabler/icons-react";
import type { Metadata } from "next";
import PageBreadcrumbs from "@/components/shared/PageBreadcrumbs";
import ContactForm from "@/components/web/contact/ContactForm";
import { getPublicSiteSettings } from "@/lib/content";

export const metadata: Metadata = {
  title: "Contact",
  description:
    "Start a conversation with Rhema Joseph about building a production web or mobile system.",
};

const availabilityLabels: Record<string, string> = {
  AVAILABLE: "Available for new projects",
  LIMITED: "Limited availability",
  BOOKED: "Currently booked",
};

export default async function ContactPage() {
  const settings = await getPublicSiteSettings();
  const contactEmail =
    settings.contact_email || process.env.NEXT_PUBLIC_CONTACT_EMAIL || "";
  const availabilityLabel =
    availabilityLabels[settings.availability_status] ||
    "Available for new projects";

  return (
    <main className="relative isolate min-h-screen overflow-hidden bg-linear-to-br from-secondary/8 via-background to-primary/5 px-6 pt-32 pb-20 sm:px-10">
      <div className="mx-auto grid w-full max-w-7xl grid-cols-1 items-start gap-12 lg:grid-cols-12 lg:gap-16">
        {/* Left Column: Breadcrumb, Heading, and Dashboard-Managed Contact Cards */}
        <div className="space-y-8 lg:col-span-5">
          <div>
            <PageBreadcrumbs
              items={[
                { label: "Home", href: "/" },
                { label: "Contact", href: "/contact" },
              ]}
            />

            <h1 className="mt-5 font-heading text-5xl leading-[1.06] font-extrabold tracking-tight text-foreground sm:text-8xl">
              Let’s Get
              <span className="block bg-linear-to-r from-foreground via-secondary to-secondary bg-clip-text text-transparent">
                in touch
              </span>
            </h1>

            <p className="mt-4 text-lg leading-snug font-medium text-foreground/85">
              Don’t hesitate to say hello — tell me what you’re building!
            </p>
          </div>

          <div className="space-y-3">
            {contactEmail && (
              <a
                href={`mailto:${contactEmail}`}
                className="group flex items-center justify-between gap-4 rounded-2xl border border-border/80 bg-card/85 p-4 shadow-xs backdrop-blur-xs transition-colors hover:border-secondary/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <span className="flex min-w-0 items-center gap-3.5">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary/10 text-secondary">
                    <IconMail size={20} stroke={1.8} aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs text-muted-foreground">
                      Email Me
                    </span>
                    <span className="block truncate text-sm font-semibold text-foreground">
                      {contactEmail}
                    </span>
                  </span>
                </span>
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-background text-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                  <IconArrowUpRight size={16} stroke={2} aria-hidden="true" />
                </span>
              </a>
            )}

            {settings.whatsapp_number && settings.whatsapp_url && (
              <a
                href={settings.whatsapp_url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center justify-between gap-4 rounded-2xl border border-border/80 bg-card/85 p-4 shadow-xs backdrop-blur-xs transition-colors hover:border-secondary/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <span className="flex min-w-0 items-center gap-3.5">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary/10 text-secondary">
                    <IconBrandWhatsapp
                      size={20}
                      stroke={1.8}
                      aria-hidden="true"
                    />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs text-muted-foreground">
                      WhatsApp
                    </span>
                    <span className="block truncate text-sm font-semibold text-foreground">
                      {settings.whatsapp_number}
                    </span>
                  </span>
                </span>
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-background text-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                  <IconArrowUpRight size={16} stroke={2} aria-hidden="true" />
                </span>
              </a>
            )}

            {settings.location && (
              <div className="flex items-center justify-between gap-4 rounded-2xl border border-border/80 bg-card/85 p-4 shadow-xs backdrop-blur-xs">
                <div className="flex min-w-0 items-center gap-3.5">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary/10 text-secondary">
                    <IconMapPin size={20} stroke={1.8} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <span className="block text-xs text-muted-foreground">
                      Based in
                    </span>
                    <span className="block text-sm font-semibold text-foreground">
                      {settings.location}
                    </span>
                  </div>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-4 rounded-2xl border border-border/80 bg-card/85 p-4 shadow-xs backdrop-blur-xs">
              <div className="flex min-w-0 items-center gap-3.5">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/20 text-primary-foreground">
                  <IconCalendarEvent
                    size={20}
                    stroke={1.8}
                    aria-hidden="true"
                  />
                </span>
                <div className="min-w-0">
                  <span className="block text-xs text-muted-foreground">
                    Availability
                  </span>
                  <span className="block text-sm font-semibold text-foreground">
                    {availabilityLabel}
                  </span>
                  {settings.availability_note && (
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {settings.availability_note}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Double-Bezel Contact Card */}
        <div className="lg:col-span-7">
          <ContactForm preferWhatsapp={settings.prefer_whatsapp_on_contact} />
        </div>
      </div>
    </main>
  );
}
