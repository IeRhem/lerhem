import Link from "next/link";
import GradientASCII from "@/components/ui/GradientASCII";
import CTAButton from "@/components/shared/CTAButton";
import { socialLinks } from "@/lib/socials";

export default function ContactFooter() {
  return (
    <footer className="relative mt-auto pt-20">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-1/2 z-1 h-full w-screen -translate-x-1/2"
      >
        <GradientASCII
          shape="horizon"
          cellSize={18}
          density={0.8}
          className="scale-y-[-1]"
        />
      </div>

      <div className="relative z-20 overflow-hidden pt-20">
        <div className="my-10 flex flex-col items-end gap-6 font-heading font-medium lg:flex-row lg:justify-between">
          <p
            data-reveal
            className="text-left text-3xl text-foreground lg:max-w-xl"
          >
            Have an idea that needs shipping? or Need a system people can trust
            with their money or data? Let’s make it real.
          </p>
          <div data-reveal>
            <CTAButton />
          </div>
        </div>

        <div className="flex items-center justify-between text-secondary-foreground">
          <div className="flex gap-4">
            {socialLinks
              .filter((link) => link.href.length > 0)
              .map((link) => (
                <Link
                  href={link.href}
                  key={link.name}
                  aria-label={link.name}
                >
                  {link.icon}
                </Link>
              ))}
          </div>
          <span className="text-xl font-semibold">&copy;2026</span>
        </div>

        <p
          aria-hidden="true"
          data-reveal
          className="mt-20 mb-[-0.14em] text-center font-bitcount text-8xl leading-none text-secondary-foreground lg:mb-[-0.16em] lg:text-[18rem]"
        >
          leRhem
        </p>
      </div>
    </footer>
  );
}
