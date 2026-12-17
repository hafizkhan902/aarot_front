import type { MetadataRoute } from "next";
import { categoriesApi, productsApi } from "@/lib/api-client";
import {
  getServerSiteSettings,
  resolveCanonicalBaseUrl,
} from "@/lib/seo-server";
import { SECTORS } from "@/lib/sectors";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const settings = await getServerSiteSettings();
  const seo = settings?.seo;
  if (seo?.sitemapEnabled === false) {
    return [];
  }

  const baseUrl = resolveCanonicalBaseUrl(settings);
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/`, lastModified: now, changeFrequency: "daily", priority: 1 },
    ...SECTORS.map((sec) => ({
      url: `${baseUrl}/sector/${sec.slug}`,
      lastModified: now,
      changeFrequency: "daily" as const,
      priority: 0.95,
    })),
    {
      url: `${baseUrl}/category/all`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/help`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.5,
    },
  ];

  try {
    const [categories, productsRes] = await Promise.all([
      categoriesApi.list(),
      productsApi.list({ page: 1, limit: 100 }),
    ]);

    const categoryRoutes: MetadataRoute.Sitemap =
      seo?.sitemapIncludeCategories === false
        ? []
        : categories
            .filter((c) => c.isActive && !c.seo?.noIndex)
            .map((cat) => ({
              url: `${baseUrl}/category/${cat.slug}`,
              lastModified: new Date(cat.updatedAt),
              changeFrequency: "daily",
              priority: 0.85,
            }));

    const productRoutes: MetadataRoute.Sitemap =
      seo?.sitemapIncludeProducts === false
        ? []
        : productsRes.items
            .filter((p) => p.isActive && !p.seo?.noIndex)
            .map((product) => ({
              url: `${baseUrl}/product/${product.slug}`,
              lastModified: new Date(product.updatedAt),
              changeFrequency: "weekly",
              priority: 0.8,
            }));

    return [...staticRoutes, ...categoryRoutes, ...productRoutes];
  } catch {
    return staticRoutes;
  }
}
