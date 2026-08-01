import type { Metadata } from "next";

// Self-hosted fonts (bundled at build time via @fontsource) rather than
// next/font/google, which fetches from Google's CDN during the build. A
// tool this project explicitly promises is self-hostable (see PRD: "Free
// and open-source technologies... no paid infrastructure, no proprietary
// lock-in") shouldn't require build-time egress to a third-party CDN —
// some self-hosted/CI environments restrict outbound network access.
import "@fontsource/space-grotesk/400.css";
import "@fontsource/space-grotesk/500.css";
import "@fontsource/space-grotesk/600.css";
import "@fontsource/space-grotesk/700.css";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/500.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "ssnsnuc.certificates",
  description:
    "Open-source bulk certificate generation. Design once, upload a CSV, generate hundreds of certificates in one click.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="font-body">{children}</body>
    </html>
  );
}
