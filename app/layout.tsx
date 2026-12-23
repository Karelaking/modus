import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, DM_Sans, Geist_Mono } from "next/font/google";
import Provider from "@/components/provider";
import { ThemeProvider } from "@/components/theme-provider";
import "./globals.css";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://modus-notes.vercel.app";

const bricolageGrotesque = Bricolage_Grotesque({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  display: "swap",
  preload: false,
});

const dmSans = DM_Sans({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Threadboard — Plain Markdown, Blocks & Infinite Canvas",
    template: "%s | Threadboard",
  },
  description:
    "A calm, portable local-first workspace unifying plain Markdown (.md) files, modular Notion-style blocks, spatial Excalidraw sketching, and a vault knowledge graph.",
  applicationName: "Threadboard",
  category: "Productivity",
  keywords: [
    "Markdown",
    "local-first notes",
    "BlockNote",
    "Excalidraw",
    "infinite canvas",
    "knowledge graph",
    "WikiLinks",
    "personal knowledge management",
  ],
  authors: [{ name: "Karelaking", url: "https://github.com/Karelaking" }],
  creator: "Karelaking",
  alternates: {
    canonical: "/",
    types: {
      "text/markdown": "/llms-full.txt",
      "text/plain": "/llms.txt",
    },
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/",
    siteName: "Threadboard",
    title: "Threadboard — Plain Markdown, Blocks & Infinite Canvas",
    description:
      "Write in plain Markdown. Organize into modular blocks. Sketch on an infinite canvas—stored locally with zero vendor lock-in.",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Threadboard workspace" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Threadboard — Plain Markdown, Blocks & Infinite Canvas",
    description:
      "A calm, portable workspace unifying plain Markdown files, modular blocks, and spatial sketching.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-snippet": -1,
      "max-image-preview": "large",
      "max-video-preview": -1,
    },
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${bricolageGrotesque.variable} ${dmSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <ThemeProvider attribute="class">
          <Provider theme={false}>{children}</Provider>
        </ThemeProvider>
      </body>
    </html>
  );
}
