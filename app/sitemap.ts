import type { MetadataRoute } from "next";
import { getBenchmark, featuredLedgerIds, pairSlug } from "@/lib/metrics";
import { articles } from "@/lib/research";
import { getReports } from "@/lib/reports";

const BASE = "https://chosen.ai";

/**
 * The public surface only. The dashboard is a private product demonstration and is excluded here
 * and in robots.ts.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const { brands, platforms, clusters, meta } = getBenchmark();
  const lastModified = new Date(`${meta.runDate}T00:00:00Z`);

  const staticRoutes = [
    "",
    "/index",
    "/compare",
    "/intents",
    "/platforms",
    "/decisions",
    "/movers",
    "/reports",
    "/methodology",
    "/research",
    "/about",
    "/partners",
    "/badges",
    "/developers",
  ];

  const pairs = new Set<string>();
  for (const a of brands) {
    for (const b of brands) {
      if (a.brand.id !== b.brand.id) pairs.add(pairSlug(a.brand.slug, b.brand.slug));
    }
  }

  return [
    ...staticRoutes.map((route) => ({
      url: `${BASE}${route || "/"}`,
      lastModified,
      changeFrequency: "weekly" as const,
      priority: route === "" ? 1 : 0.8,
    })),
    ...brands.map((record) => ({
      url: `${BASE}/brands/${record.brand.slug}`,
      lastModified,
      changeFrequency: "weekly" as const,
      priority: 0.9,
    })),
    ...[...pairs].map((slug) => ({
      url: `${BASE}/compare/${slug}`,
      lastModified,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
    ...clusters.map((record) => ({
      url: `${BASE}/intents/${record.cluster.slug}`,
      lastModified,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
    ...platforms.map((record) => ({
      url: `${BASE}/platforms/${record.platform.slug}`,
      lastModified,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
    ...getReports().map((report) => ({
      url: `${BASE}/reports/${report.period}`,
      lastModified,
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
    ...articles.map((article) => ({
      url: `${BASE}/research/${article.slug}`,
      lastModified,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
    ...featuredLedgerIds(24).map((id) => ({
      url: `${BASE}/decisions/${id}`,
      lastModified,
      changeFrequency: "weekly" as const,
      priority: 0.4,
    })),
  ];
}
