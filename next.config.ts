import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  allowedDevOrigins: ["127.0.0.1"],
  turbopack: { root: process.cwd() },
  // The badge sat over the street in every phone picture. Build and runtime errors still show.
  devIndicators: false,
  // Addresses from before the site moved to isokra.ai's design (2026-12-11), and where they live
  // now. Temporary (307), so they can still change.
  redirects() {
    return [
      { source: "/partners", destination: "/pilot", permanent: false },
      { source: "/terms", destination: "/retailers", permanent: false },
      { source: "/advertisers", destination: "/brands", permanent: false },
      { source: "/protocol", destination: "/developers", permanent: false },
      { source: "/standoff", destination: "/doors#record", permanent: false },
      // A visit's receipt is checked, and can be broken, on the developer page.
      { source: "/visits/:id", destination: "/developers?visit=:id#check", permanent: false },
    ];
  },
};

export default nextConfig;
