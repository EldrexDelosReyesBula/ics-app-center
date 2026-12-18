import type { Metadata, Viewport } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import { Providers } from "@/components/providers/providers";
import { themeInitScript } from "@/components/providers/theme-provider";
import { SiteChrome } from "@/components/layout/site-chrome";
import { siteUrl } from "@/lib/env";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space-grotesk",
  display: "swap",
});

function metadataBase(): URL {
  try {
    return new URL(siteUrl);
  } catch {
    return new URL("http://localhost:3000");
  }
}

export const metadata: Metadata = {
  metadataBase: metadataBase(),
  title: {
    default: "ICS App Center — OnePass app marketplace",
    template: "%s — ICS App Center",
  },
  description:
    "Discover, explore, and connect ICS ecosystem apps with OnePass sign-in. Live listing data from OnePass, verified developer badges, declared permissions shown before you connect.",
  applicationName: "ICS App Center",
  keywords: ["ICS", "OnePass", "app directory", "marketplace", "Navotas Polytechnic College"],
  authors: [{ name: "Integrated Computer Society", url: "https://onepass-gdbe.onrender.com" }],
  creator: "Integrated Computer Society",
  publisher: "Integrated Computer Society",
  category: "technology",
  alternates: {
    canonical: "/",
  },
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    shortcut: "/icon-192.png",
    apple: "/apple-touch-icon.png",
  },
  openGraph: {
    type: "website",
    siteName: "ICS App Center",
    title: "ICS App Center — OnePass app marketplace",
    description:
      "Discover ICS ecosystem apps, see developer verification and declared permissions, and connect with OnePass sign-in.",
    url: siteUrl,
  },
  twitter: {
    card: "summary_large_image",
    title: "ICS App Center",
    description: "The marketplace for ICS OnePass apps.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#8c1d27" },
    { media: "(prefers-color-scheme: dark)", color: "#09090b" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${inter.variable} ${spaceGrotesk.variable}`}>
      <head>
        {/* Applies saved/system theme before first paint to avoid a flash. */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="flex min-h-screen flex-col">
        <Providers>
          <SiteChrome>{children}</SiteChrome>
        </Providers>
      </body>
    </html>
  );
}
