import React from "react";
import type { Metadata } from "next";
import { categoriesApi } from "@/lib/api-client";
import type { ApiCategory } from "@/lib/api-types";
import {
  getServerSiteSettings,
  resolveCanonicalBaseUrl,
} from "@/lib/seo-server";
import { CategoryListingClient } from "@/components/storefront/CategoryListingClient";

async function findLiveCategory(slug: string): Promise<ApiCategory | null> {
  if (slug === "all") return null;
  try {
    const categories = await categoriesApi.list();
    return categories.find((c) => c.slug === slug || c._id === slug) ?? null;
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const [settings, cat] = await Promise.all([
    getServerSiteSettings(),
    findLiveCategory(slug),
  ]);
  const baseUrl = resolveCanonicalBaseUrl(settings);
  const fallbackOg = settings?.seo?.defaultOgImage?.trim();

  if (slug === "all") {
    const canonical = `${baseUrl}/category/all`;
    return {
      title: "All Wholesale Products",
      description: "Browse the live wholesale product catalog.",
      alternates: { canonical },
      openGraph: {
        title: "All Wholesale Products",
        description: "Browse the live wholesale product catalog.",
        url: canonical,
        ...(fallbackOg ? { images: [{ url: fallbackOg }] } : {}),
      },
    };
  }

  if (cat) {
    const seo = cat.seo;
    const title = seo?.metaTitle?.trim() || `${cat.name} — Wholesale Catalog`;
    const description =
      seo?.metaDescription?.trim() ||
      cat.description ||
      `${cat.name} wholesale catalog`;
    const canonical = seo?.canonicalUrl?.trim() || `${baseUrl}/category/${cat.slug}`;
    const ogTitle = seo?.ogTitle?.trim() || title;
    const ogDescription = seo?.ogDescription?.trim() || description;
    const ogImage = seo?.ogImage?.trim() || fallbackOg;
    const keywords = seo?.keywords?.filter(Boolean);

    return {
      title,
      description,
      ...(keywords && keywords.length > 0 ? { keywords } : {}),
      alternates: { canonical },
      ...(seo?.noIndex || seo?.noFollow
        ? { robots: { index: !seo?.noIndex, follow: !seo?.noFollow } }
        : {}),
      openGraph: {
        title: ogTitle,
        description: ogDescription,
        url: canonical,
        ...(ogImage ? { images: [{ url: ogImage }] } : {}),
      },
    };
  }

  return {
    title: "Category Catalog",
    alternates: { canonical: `${baseUrl}/category/${slug}` },
  };
}

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [settings, cat] = await Promise.all([
    getServerSiteSettings(),
    findLiveCategory(slug),
  ]);
  const baseUrl = resolveCanonicalBaseUrl(settings);

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: `${baseUrl}/`,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: slug === "all" ? "All Products" : cat?.name || "Category",
        item: `${baseUrl}/category/${cat?.slug || slug}`,
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <CategoryListingClient slug={slug} />
    </>
  );
}
