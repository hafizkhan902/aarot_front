import React from "react";
import type { Metadata } from "next";
import { SITE_CONFIG } from "@/lib/config";
import {
  getServerSiteSettings,
  resolveCanonicalBaseUrl,
} from "@/lib/seo-server";
import { HomeClient } from "@/components/storefront/HomeClient";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getServerSiteSettings();
  const seo = settings?.seo;
  const siteName = settings?.siteName?.trim() || SITE_CONFIG.name;
  const baseUrl = resolveCanonicalBaseUrl(settings);
  const title =
    seo?.defaultMetaTitle?.trim() ||
    `${siteName} — ${settings?.tagline?.trim() || "Wholesale Catalog"}`;
  const description =
    seo?.defaultMetaDescription?.trim() ||
    settings?.heroSubtitle?.trim() ||
    SITE_CONFIG.description;
  const ogImage = seo?.defaultOgImage?.trim() || settings?.heroImageUrl?.trim();

  return {
    title: { absolute: title },
    description,
    alternates: { canonical: baseUrl },
    openGraph: {
      title,
      description,
      url: baseUrl,
      ...(ogImage ? { images: [{ url: ogImage }] } : {}),
    },
  };
}

export default function HomePage() {
  return <HomeClient />;
}
