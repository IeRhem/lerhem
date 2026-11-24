import type { Metadata } from "next";
import ContactForm from "./ContactForm";

export const metadata: Metadata = {
  title: "Get in Touch — leRhem",
  description:
    "Start a conversation with Rhema Joseph about building a production web or mobile system.",
};

export default function ContactPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-10 px-6 pt-32 pb-20 sm:px-10">
      <header>
        <p className="text-sm font-medium tracking-wider text-secondary uppercase">
          Start a project
        </p>
        <h1 className="mt-2 font-heading text-4xl font-bold text-foreground sm:text-6xl">
          Let’s ship something dependable
        </h1>
        <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
          Tell me about the system you need built or untangled. I review every
          inquiry personally and respond within one business day.
        </p>
      </header>

      <ContactForm />
    </main>
  );
}
