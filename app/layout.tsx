import type { Metadata } from "next";
import Script from "next/script";
import { Hanken_Grotesk, IBM_Plex_Mono, Sofia_Sans_Extra_Condensed } from "next/font/google";
import "./globals.css";

// Fonts from DESIGN.md Type. The frontend builder sets the tokens that use these variables.
const display = Sofia_Sans_Extra_Condensed({
  variable: "--font-display",
  weight: "800",
  subsets: ["latin"],
  display: "swap",
});

const body = Hanken_Grotesk({
  variable: "--font-body",
  weight: ["400", "500", "600"],
  subsets: ["latin"],
  display: "swap",
});

const mono = IBM_Plex_Mono({
  variable: "--font-mono",
  weight: ["400", "500"],
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Rehearsal Map",
  description:
    "Plan the scrim blocks before a Fearless series so the champions your players never scrimmed get played first.",
};

// Applies the saved theme before first paint, so a dark-theme visitor sees no light flash.
const themeScript = `try{var t=localStorage.getItem("rehearsal-map.theme");if(t==="dark"||t==="light"){document.documentElement.dataset.theme=t}}catch(e){}`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className={`${display.variable} ${body.variable} ${mono.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        {children}
        <Script
          src="https://analytics.ugmi.ca/script.js"
          data-website-id="ffe1a4fd-c1c7-42b3-a22f-fd02fa283e3a"
          strategy="afterInteractive"
        />
      </body>
    </html>
  );
}
