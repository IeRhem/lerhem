import type { Metadata } from "next";
import { ServiceCards } from "@/components/web/ServiceCard";
import ContactFooter from "@/components/sections/ContactFooter";

export const metadata: Metadata = {
  title: "Services — leRhem",
  description:
    "Full-stack web applications, accessible front-end systems, and production infrastructure built by Rhema Joseph.",
};

export default function ServicesPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col gap-12 px-6 pt-32 pb-16 sm:px-10">
      <header className="max-w-3xl">
        <p className="text-sm font-medium tracking-wider text-secondary uppercase">
          Capabilities
        </p>
        <h1 className="mt-3 font-heading text-5xl font-bold text-foreground sm:text-6xl">
          Systems built to survive production
        </h1>
        <p className="mt-4 text-xl leading-relaxed text-muted-foreground">
          From database schema and payment webhooks to accessible UI primitives,
          every engagement ships with clean architecture, clear milestones, and
          transparent progress tracking on your client portal.
        </p>
      </header>

      <section aria-labelledby="service-offerings">
        <h2 id="service-offerings" className="visually-hidden">
          Service offerings
        </h2>
        <ServiceCards />
      </section>

      <ContactFooter />
    </main>
  );
}
