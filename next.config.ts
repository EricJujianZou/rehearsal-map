import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // better-sqlite3 is a native module; Next.js must load it from node_modules, not bundle it.
  serverExternalPackages: ["better-sqlite3"],
  // The demo video slides are one static file in public/slides; this serves it at /slides as well as /slides/index.html.
  async rewrites() {
    return [{ source: "/slides", destination: "/slides/index.html" }];
  },
};

export default nextConfig;
