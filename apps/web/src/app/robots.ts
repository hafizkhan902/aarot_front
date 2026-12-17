import type { MetadataRoute } from "next";
import {
  getServerSiteSettings,
  resolveCanonicalBaseUrl,
} from "@/lib/seo-server";

export const dynamic = "force-dynamic";

const DEFAULT_DISALLOW = [
  "/account",
  "/admin",
  "/seller",
  "/cart",
  "/checkout",
  "/order-confirmation",
  "/order-lookup",
];

export default async function robots(): Promise<MetadataRoute.Robots> {
  const settings = await getServerSiteSettings();
  const baseUrl = resolveCanonicalBaseUrl(settings);
  const seo = settings?.seo;
  const disallow =
    seo?.robotsDisallowPaths && seo.robotsDisallowPaths.length > 0
      ? seo.robotsDisallowPaths
      : DEFAULT_DISALLOW;

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow,
    },
    ...(seo?.sitemapEnabled === false
      ? {}
      : { sitemap: `${baseUrl}/sitemap.xml` }),
  };
}
