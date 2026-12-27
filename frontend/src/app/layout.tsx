/* eslint-disable @next/next/no-css-tags, @next/next/no-page-custom-font */
import type { Metadata, Viewport } from "next";
import Script from "next/script";
import type { ReactNode } from "react";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const appBaseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://careerecosystem.in";

export const metadata: Metadata = {
  metadataBase: new URL(appBaseUrl),
  title: {
    default: "Career Ecosystem — Build Skills. Prove Your Work. Shape Your Career.",
    template: "%s | Career Ecosystem",
  },
  description:
    "Connect students (18+), companies, and college placement cells where verified projects, skill assessments, and employer reviews back every career record.",
  keywords: [
    "Career Ecosystem",
    "Work Proof Passport",
    "Mysuru Bengaluru campus pilot",
    "verified student skills India",
    "college placement platform",
    "Real-World Problem Exchange",
  ],
  openGraph: {
    type: "website",
    siteName: "Career Ecosystem",
    title: "Career Ecosystem — Build Skills. Prove Your Work. Shape Your Career.",
    description:
      "Verified Work Proof Passports, skill gap checks, real-world problem briefs, and campus placement tracking in one platform.",
    images: [{ url: "/share.jpg", width: 1200, height: 630, alt: "Career Ecosystem" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Career Ecosystem — Build Skills. Prove Your Work. Shape Your Career.",
    description:
      "Prove your skills through real projects and verified work evidence instead of resumes alone.",
    images: ["/share.jpg"],
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      data-type="software"
      data-radius="soft"
      data-ground="sky"
      data-buttons="pill"
      data-motion=""
      suppressHydrationWarning
    >
      <head suppressHydrationWarning>
        <meta name="site-kind" content="software" />
        <meta name="page-type" content="software" />
        <meta name="theme-color" content="#f7f9fa" />
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Familjen+Grotesk:wght@400..700&family=IBM+Plex+Mono:wght@400;500&display=swap"
          rel="stylesheet"
        />
        <link rel="stylesheet" href="/assets/system.css" />
        <link rel="stylesheet" href="/assets/ui/cards.css" />
        <link rel="stylesheet" href="/assets/motion/motion.css" />
        <link rel="stylesheet" href="/assets/backgrounds/backgrounds.css" />
        <link rel="stylesheet" href="/assets/layout/layout.css" />
        <link rel="stylesheet" href="/assets/icons/icon.css" />
        <link rel="stylesheet" href="/assets/ui/base.css" />
        <link rel="stylesheet" href="/assets/ui/window/fragment.css" />
        <link rel="stylesheet" href="/assets/ui/pipeline-board/fragment.css" />
        <link rel="stylesheet" href="/assets/ui/toggles/fragment.css" />
        <link rel="stylesheet" href="/assets/ui/notify/fragment.css" />
        <link rel="stylesheet" href="/assets/ui/checklist/fragment.css" />
        <link rel="stylesheet" href="/assets/ui/stat/fragment.css" />
        <link rel="stylesheet" href="/assets/ui/doc/fragment.css" />
        <link rel="stylesheet" href="/assets/diagrams/diagram.css" />
        <link rel="stylesheet" href="/styles/public-extra.css" />
        <style
          dangerouslySetInnerHTML={{
            __html: `
:root {
  --p-bg: #f7f9fa; --p-surface: #ecf0f2; --p-ink: #1f3038; --p-muted: #5d6b72;
  --p-accent: #0d7480; --p-accent-ink: #ffffff; --p-action: #0d7480; --p-action-ink: #ffffff;
  --p-inv-bg: #1f3038; --p-inv-surface: #2c3c44; --p-inv-ink: #f7f9fa; --p-inv-muted: #9ea7ab;
  --p-inv-accent: #f7f9fa; --p-inv-accent-ink: #1f3038; --p-inv-action: #f7f9fa; --p-inv-action-ink: #1f3038;
  --font-display: "Familjen Grotesk", system-ui, sans-serif;
  --font-text: "Familjen Grotesk", system-ui, sans-serif;
  --font-mono: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  --display-weight: 400;
  --display-tracking: -0.03em;
  --display-tracking-xl: -0.04em;
}`,
          }}
        />
        <link rel="modulepreload" href="/assets/moments/moments.js" />
        <link rel="modulepreload" href="/assets/moments/lib.js" />
        <link
          rel="modulepreload"
          href="/assets/moments/liquid-type/moment.js"
        />
        <link
          rel="modulepreload"
          href="/assets/moments/counter-rolls/moment.js"
        />
      </head>
      <body suppressHydrationWarning>
        {children}
        <Script
          id="ce-boot-guards"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{
            __html:
              "document.documentElement.classList.add('m-enter');setTimeout(()=>document.documentElement.classList.add('m-enter-done'),700);document.documentElement.classList.add('mo-js');setTimeout(()=>document.documentElement.classList.add('mo-safe'),2500);",
          }}
        />
        <Script
          id="ce-backgrounds-js"
          src="/assets/backgrounds/backgrounds.js"
          strategy="beforeInteractive"
        />
      </body>
    </html>
  );
}
