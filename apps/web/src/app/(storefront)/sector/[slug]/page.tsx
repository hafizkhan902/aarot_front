import React, { Suspense } from "react";
import type { Metadata } from "next";
import { getSectorMeta } from "@/lib/sectors";
import {
  getServerSiteSettings,
  resolveCanonicalBaseUrl,
} from "@/lib/seo-server";
import { SectorPageClient } from "@/components/storefront/SectorPageClient";
import { ProductGridSkeleton } from "@/components/ui/Skeleton";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const sector = getSectorMeta(slug);
  if (!sector) {
    return { title: "Section Not Found" };
  }
  const settings = await getServerSiteSettings();
  const baseUrl = resolveCanonicalBaseUrl(settings);
  const canonical = `${baseUrl}/sector/${sector.slug}`;
  const title = `${sector.label} — Wholesale Catalog`;
  const description = `Browse ${sector.label} categories and wholesale products with tiered bulk pricing.`;
  const ogImage = settings?.seo?.defaultOgImage?.trim();

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      title,
      description,
      url: canonical,
      ...(ogImage ? { images: [{ url: ogImage }] } : {}),
    },
  };
}

export default async function SectorPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-5 lg:px-6">
          <ProductGridSkeleton count={8} />
        </div>
      }
    >
      <SectorPageClient slug={slug} />
    </Suspense>
  );
}
