import type { Metadata } from "next";
import { Suspense } from "react";
import { Bodoni_Moda, Geist, Geist_Mono, Libre_Franklin, Source_Serif_4, Space_Grotesk } from "next/font/google";
import localFont from "next/font/local";
import {Toaster} from "@/components/ui/sonner";
import PageViewBeacon from "@/components/PageViewBeacon";
import "./globals.css";
import "./paper.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Display face — page titles and section headers only. The squared, slightly
// technical letterforms give headings a voice of their own while Geist keeps
// body text and data quiet. Wired to h1/h2 in globals.css.
const spaceGrotesk = Space_Grotesk({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

// Paper design (lib/paper.ts + app/paper.css), the FeedCast main site's faces:
// Bodoni Moda (page titles, dateline, wordmark), Source Serif 4 (headings,
// figures, prose), Libre Franklin (labels, tables, chrome — tabular numerals).
// All SIL OFL 1.1 (texts in app/fonts/paper/), self-hosted by next/font,
// latin only, variable. Geist / Space Grotesk stay loaded as fallbacks for
// anything outside html[data-paper].
const paperDisplay = Bodoni_Moda({
  subsets: ["latin"],
  weight: "variable",
  axes: ["opsz"],
  style: ["normal"],
  display: "swap",
  variable: "--font-paper-display",
});
const paperText = Source_Serif_4({
  subsets: ["latin"],
  weight: "variable",
  axes: ["opsz"],
  style: ["normal", "italic"],
  display: "swap",
  variable: "--font-paper-text",
});
const paperSans = Libre_Franklin({
  subsets: ["latin"],
  weight: "variable",
  display: "swap",
  variable: "--font-paper-sans",
});
// Dashes only (2 KB Source Serif 4 subset, from the main site): Bodoni Moda's
// hyphen / dashes thin to a hairline at display sizes.
const paperDash = localFont({
  src: "./fonts/paper/paper-dash.woff2",
  weight: "200 900",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+002D, U+2010-2015, U+2212" }],
  variable: "--font-paper-dash",
});

const SITE_URL = "https://markets.feedcast.news";
const SITE_NAME = "FeedCast Markets";
const SITE_DESCRIPTION =
  "FeedCast Markets — track the markets (delayed data), set personalized alerts, and explore detailed company insights. A derivative of OpenStock by Open Dev Society, licensed AGPL-3.0.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: SITE_NAME,
    // Per-page `title: 'Watchlists'` renders as "Watchlists · FeedCast Markets".
    template: `%s · ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  alternates: { canonical: "/" },
  // Public for SEO — let crawlers index everything they can reach. Members-only
  // pages self-gate at the server (redirect / notFound), so they never render
  // indexable content to a crawler anyway.
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large" },
  },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    url: SITE_URL,
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
  },
};

export default function RootLayout({
                                       children,
                                   }: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        // data-paper switches on the paper type, rules and fills in app/paper.css.
        <html
            lang="en"
            className={`dark ${paperDisplay.variable} ${paperText.variable} ${paperSans.variable} ${paperDash.variable}`}
            data-paper=""
        >
            <body
                className={`${geistSans.variable} ${geistMono.variable} ${spaceGrotesk.variable} antialiased`}
            >
                {children}
                <Toaster/>
                {/* Cookieless first-party page-view counting (POST /api/a). */}
                <Suspense fallback={null}>
                    <PageViewBeacon/>
                </Suspense>
            </body>
        </html>
    );
}
