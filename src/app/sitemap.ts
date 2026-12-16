import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/env";
import { fetchPublicApps } from "@/lib/onepass-server";

export const revalidate = 3600;

/** Static routes plus one entry per live OnePass catalog app. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl.replace(/\/$/, "");
  const now = new Date();
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${base}/`, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${base}/onepass`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    { url: `${base}/developer`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${base}/docs`, lastModified: now, changeFrequency: "weekly", priority: 0.6 },
    { url: `${base}/privacy`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
    { url: `${base}/terms`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
  ];

  try {
    const { apps } = await fetchPublicApps();
    const appRoutes: MetadataRoute.Sitemap = apps.map((app) => ({
      url: `${base}/apps/${encodeURIComponent(app.id)}`,
      lastModified: app.created_at ? new Date(app.created_at) : now,
      changeFrequency: "weekly",
      priority: 0.8,
    }));
    return [...staticRoutes, ...appRoutes];
  } catch {
    return staticRoutes;
  }
}
