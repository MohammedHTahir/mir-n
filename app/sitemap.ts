import type { MetadataRoute } from "next";
import {
  COMPETITOR_COMPARISONS,
  SITE_URL,
  VULNERABILITY_GUIDES,
} from "@/lib/seo-data";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: SITE_URL,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${SITE_URL}/scan`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.95,
    },
    {
      url: `${SITE_URL}/vulnerabilities`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/privacy`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.3,
    },
    {
      url: `${SITE_URL}/terms`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.3,
    },
  ];

  const vulnerabilityRoutes: MetadataRoute.Sitemap = VULNERABILITY_GUIDES.map(
    (guide) => ({
      url: `${SITE_URL}/vulnerabilities/${guide.slug}`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.85,
    })
  );

  const comparisonRoutes: MetadataRoute.Sitemap = COMPETITOR_COMPARISONS.map(
    (comp) => ({
      url: `${SITE_URL}/vs/${comp.slug}`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.85,
    })
  );

  return [...staticRoutes, ...vulnerabilityRoutes, ...comparisonRoutes];
}
