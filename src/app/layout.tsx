// Self-hosted fonts: no request to Google.
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/fraunces";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: { default: "Locabey Editor", template: "%s · Locabey Editor" },
  robots: { index: false, follow: false },
};
// Browser bar on phones: same bordeaux as the top bar. "cover" gives the room to leave under the tab bar on an iPhone.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#6d203d",
};
// Every page reads live data (D1) or the session: nothing is prerendered at build time.
export const dynamic = "force-dynamic";

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <body className="antialiased">{children}</body>
    </html>
  );
}
