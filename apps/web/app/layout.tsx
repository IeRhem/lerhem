import type { Metadata } from "next";
import { Geist, Geist_Mono, Bitcount_Grid_Double, Raleway, Poppins } from "next/font/google";
import { Suspense } from "react";
import { THEME_INIT_SCRIPT } from "@lerhem/ui";
import "./globals.css";
import AnalyticsTracker from "@/components/shared/AnalyticsTracker";
import Navbar from "@/components/web/Navbar";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const raleway = Raleway({
  subsets: ['latin'],
  variable: '--font-raleway',
  display: 'swap',
})

const poppins = Poppins({
  weight: ['100', '200', '300', '400', '500', '600', '700'],
  subsets: ['latin'],
  variable: '--font-poppins',
  display: 'swap',
})

const bitcountGridDouble = Bitcount_Grid_Double({
  subsets: ['latin'],
  variable: '--font-bitcount-grid-double',
  display: 'swap',
  adjustFontFallback: false,
})

const siteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://lerhem.dev"
).replace(/\/$/, "");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "leRhem — Full-Stack Engineer",
    template: "%s | leRhem",
  },
  description:
    "Rhema Joseph (leRhem) — full-stack software engineer building reliable fintech APIs, client platforms, and modern web systems.",
  openGraph: {
    type: "website",
    siteName: "leRhem",
    title: "leRhem — Full-Stack Engineer",
    description:
      "Production software engineering case studies, technical journal, and freelance systems architecture.",
    url: siteUrl,
  },
  twitter: {
    card: "summary_large_image",
    title: "leRhem — Full-Stack Engineer",
    description:
      "Production software engineering case studies, technical journal, and freelance systems architecture.",
  },
  alternates: {
    types: {
      "application/rss+xml": `${siteUrl}/feed.xml`,
    },
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${bitcountGridDouble.variable} ${raleway.variable} ${poppins.variable} h-full antialiased`}
    >
      <head>
        <meta name="color-scheme" content="light dark" />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">
        <Suspense fallback={null}>
          <Navbar />
        </Suspense>
        <Suspense fallback={null}>
          <AnalyticsTracker />
        </Suspense>
        {children}
      </body>
    </html>
  );
}