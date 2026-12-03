import type { Metadata } from "next";
import {
  Bitcount_Grid_Double,
  Geist,
  Geist_Mono,
  Poppins,
  Raleway,
} from "next/font/google";
import { THEME_INIT_SCRIPT } from "@lerhem/ui";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const raleway = Raleway({
  subsets: ["latin"],
  variable: "--font-raleway",
  display: "swap",
});

const poppins = Poppins({
  weight: ["300", "400", "500", "600", "700"],
  subsets: ["latin"],
  variable: "--font-poppins",
  display: "swap",
});

const bitcountGridDouble = Bitcount_Grid_Double({
  subsets: ["latin"],
  variable: "--font-bitcount-grid-double",
  display: "swap",
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  title: "leRhem Portal",
  description: "Operations dashboard and client project portal for leRhem.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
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
      <body className="min-h-full bg-background text-foreground">{children}</body>
    </html>
  );
}
