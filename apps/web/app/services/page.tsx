import type { Metadata } from "next";
import PageBreadcrumbs from "@/components/shared/PageBreadcrumbs";
import { ServiceCards } from "@/components/web/ServiceCard";
import ContactFooter from "@/components/shared/ContactFooter";

export const metadata: Metadata = {
  title: "Services — leRhem",
  description:
    "Full-stack web applications, accessible front-end systems, and production infrastructure built by Rhema Joseph.",
};

export default function ServicesPage() {
  return (
    <div className="overflow-x-clip">
      <main className="mx-auto flex min-h-screen w-full max-w-7xl flex-col gap-12 px-6 pt-32 pb-0 sm:px-10">
        <header className="max-w-3xl">
          <PageBreadcrumbs
            items={[
              { label: "Home", href: "/" },
              { label: "Services", href: "/services" },
            ]}
          />
          <h1 className="mt-4 font-heading text-5xl font-bold text-foreground sm:text-6xl">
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
    </div>
  );
}
