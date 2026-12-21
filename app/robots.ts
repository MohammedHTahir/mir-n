import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo-data";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/scan", "/vulnerabilities", "/vs/", "/privacy", "/terms"],
        disallow: ["/workspace", "/api/", "/sign-in", "/sign-up"],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
