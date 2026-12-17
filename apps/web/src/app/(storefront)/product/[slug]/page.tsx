import React from "react";
import type { Metadata } from "next";
import { productsApi } from "@/lib/api-client";
import type { PublicProduct } from "@/lib/api-types";
import { SITE_CONFIG } from "@/lib/config";
import { formatTk } from "@/lib/format";
import {
  getServerSiteSettings,
  resolveCanonicalBaseUrl,
} from "@/lib/seo-server";
import { ProductDetailClient } from "@/components/storefront/ProductDetailClient";

async function findLiveProduct(slugOrId: string): Promise<PublicProduct | null> {
  try {
    if (/^[0-9a-fA-F]{24}$/.test(slugOrId)) {
      return await productsApi.getById(slugOrId);
    }
    const res = await productsApi.list({ search: slugOrId, limit: 20 });
    return res.items.find((p) => p.slug === slugOrId) ?? null;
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
  const [settings, product] = await Promise.all([
    getServerSiteSettings(),
    findLiveProduct(slug),
  ]);

  if (!product) {
    return { title: "Product Details" };
  }

  const baseUrl = resolveCanonicalBaseUrl(settings);
  const siteName = settings?.siteName?.trim() || SITE_CONFIG.name;
  const currencySymbol = settings?.currencySymbol?.trim() || SITE_CONFIG.currencyLabel;
  const seo = product.seo;

  const defaultTitle = `${product.name} (${formatTk(product.basePrice, currencySymbol)})`;
  const title = seo?.metaTitle?.trim() || defaultTitle;
  const description =
    seo?.metaDescription?.trim() || product.description || product.name;
  const canonical =
    seo?.canonicalUrl?.trim() || `${baseUrl}/product/${product.slug}`;
  const ogTitle =
    seo?.ogTitle?.trim() ||
    `${product.name} — ${formatTk(product.basePrice, currencySymbol)} | ${siteName}`;
  const ogDescription = seo?.ogDescription?.trim() || description;
  const ogImage =
    seo?.ogImage?.trim() ||
    product.images[0] ||
    settings?.seo?.defaultOgImage?.trim();
  const keywords =
    seo?.keywords && seo.keywords.length > 0
      ? seo.keywords.filter(Boolean)
      : product.tags.filter(Boolean);

  return {
    title,
    description,
    ...(keywords.length > 0 ? { keywords } : {}),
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
    twitter: {
      card: settings?.seo?.twitterCard || "summary_large_image",
      title: ogTitle,
      description: ogDescription,
      ...(ogImage ? { images: [ogImage] } : {}),
    },
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [settings, product] = await Promise.all([
    getServerSiteSettings(),
    findLiveProduct(slug),
  ]);

  const baseUrl = resolveCanonicalBaseUrl(settings);
  const currencyCode = settings?.currencyCode?.trim() || SITE_CONFIG.currencyCode;

  const categoryObj =
    product && typeof product.category === "object" && product.category
      ? product.category
      : undefined;

  const productJsonLd = product
    ? {
        "@context": "https://schema.org",
        "@type": "Product",
        name: product.name,
        description: product.seo?.metaDescription || product.description || product.name,
        image: product.images.map((url) =>
          url.startsWith("http") ? url : `${baseUrl}${url}`
        ),
        sku: product.sku,
        category: categoryObj?.name,
        offers: {
          "@type": "Offer",
          url: `${baseUrl}/product/${product.slug}`,
          priceCurrency: currencyCode,
          price: product.basePrice,
          availability:
            product.stockQuantity <= 0
              ? "https://schema.org/OutOfStock"
              : "https://schema.org/InStock",
        },
      }
    : null;

  const breadcrumbJsonLd = product
    ? {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${baseUrl}/`,
          },
          ...(categoryObj
            ? [
                {
                  "@type": "ListItem",
                  position: 2,
                  name: categoryObj.name,
                  item: `${baseUrl}/category/${categoryObj.slug}`,
                },
                {
                  "@type": "ListItem",
                  position: 3,
                  name: product.name,
                  item: `${baseUrl}/product/${product.slug}`,
                },
              ]
            : [
                {
                  "@type": "ListItem",
                  position: 2,
                  name: product.name,
                  item: `${baseUrl}/product/${product.slug}`,
                },
              ]),
        ],
      }
    : null;

  return (
    <>
      {productJsonLd ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
        />
      ) : null}
      {breadcrumbJsonLd ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
        />
      ) : null}
      <ProductDetailClient key={slug} slug={slug} />
    </>
  );
}
