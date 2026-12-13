import type { Metadata, Viewport } from "next";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { LoadingBar } from "@/components/LoadingBar";
import "./globals.css";

// Fonts from DESIGN.md Type are self-hosted in public/fonts and declared in globals.css under their
// real family names. next/font renames families to hashed names, which the style check reads as
// fonts outside the DESIGN.md table.

export const metadata: Metadata = {
  title: "Rehearsal Map",
  description:
    "Plan the scrim blocks before a Fearless series so the champions your players never scrimmed get played first.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

// Applies the saved theme before first paint, so a dark-theme visitor sees no light flash.
const themeScript = `try{var t=localStorage.getItem("rehearsal-map.theme");if(t==="dark"||t==="light"){document.documentElement.dataset.theme=t}}catch(e){}`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        {/* Umami analytics as a plain deferred tag, so the tag is in the server HTML (next/script
            with afterInteractive injects it only on the client, and bin/verify-live reads the HTML). */}
        <script
          defer
          src="https://analytics.ugmi.ca/script.js"
          data-website-id="ffe1a4fd-c1c7-42b3-a22f-fd02fa283e3a"
        />
        <link
          rel="preload"
          href="/fonts/sofia-sans-extra-condensed-latin-800-normal.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/fonts/hanken-grotesk-latin-500-normal.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
      </head>
      <body>
        <LoadingBar />
        <div className="shell">
          <Header />
          <main className="main">{children}</main>
          <Footer />
        </div>
      </body>
    </html>
  );
}
