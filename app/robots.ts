import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // The dashboard is a private product demonstration, not a public claim.
        disallow: ["/dashboard", "/dashboard/"],
      },
    ],
    sitemap: "https://chosen.ai/sitemap.xml",
  };
}
