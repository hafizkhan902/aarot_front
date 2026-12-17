"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, MapPin, RefreshCw, Truck, Zap } from "lucide-react";
import { useAppDataStore } from "@/stores/appDataStore";
import { EXPRESS_RADIUS_KM, useExpressStore } from "@/stores/expressStore";
import { useSiteSettingsStore } from "@/stores/siteSettingsStore";
import { productsApi } from "@/lib/api-client";
import { mapApiProduct } from "@/lib/mappers";
import type { Product } from "@/lib/types";
import { useMounted } from "@/lib/useMounted";
import { ProductCard } from "./ProductCard";
import { HeroSlider } from "./HeroSlider";
import { FeaturedProductsCarousel } from "./FeaturedProductsCarousel";
import { ProductGridSkeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Button";
import { formatSellerLocationText } from "@/components/ui/OsmLocationPicker";
import { formatTk } from "@/lib/format";
import { SITE_CONFIG } from "@/lib/config";
import { SECTORS } from "@/lib/sectors";

export function HomeClient() {
  const mounted = useMounted();
  const categories = useAppDataStore((s) => s.categories);
  const products = useAppDataStore((s) => s.products);
  const catalogLoaded = useAppDataStore((s) => s.catalogLoaded);
  const catalogLoading = useAppDataStore((s) => s.catalogLoading);
  const catalogError = useAppDataStore((s) => s.catalogError);
  const fetchCatalog = useAppDataStore((s) => s.fetchCatalog);
  const settings = useSiteSettingsStore((s) => s.settings);

  const expressEnabled = useExpressStore((s) => s.expressEnabled);
  const userLocation = useExpressStore((s) => s.userLocation);
  const disableExpress = useExpressStore((s) => s.disableExpress);
  const openLocationModal = useExpressStore((s) => s.openLocationModal);

  const expressActive = Boolean(mounted && expressEnabled && userLocation);
  const [expressProducts, setExpressProducts] = useState<Product[]>([]);
  const [expressLoading, setExpressLoading] = useState(false);
  const [expressError, setExpressError] = useState("");

  useEffect(() => {
    if (!expressActive || !userLocation) {
      setExpressProducts([]);
      setExpressError("");
      setExpressLoading(false);
      return;
    }

    let cancelled = false;
    setExpressLoading(true);
    setExpressError("");
    productsApi
      .list({
        page: 1,
        limit: 100,
        lat: userLocation.latitude,
        lng: userLocation.longitude,
        radiusKm: EXPRESS_RADIUS_KM,
      })
      .then((res) => {
        if (cancelled) return;
        setExpressProducts(
          res.items.map((p) => mapApiProduct(p, categories))
        );
        setExpressLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setExpressError(
          err instanceof Error
            ? err.message
            : "Failed to filter nearby Express products."
        );
        setExpressLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    expressActive,
    userLocation?.latitude,
    userLocation?.longitude,
    categories,
    userLocation,
  ]);

  const activeProducts = useMemo(
    () =>
      expressActive
        ? expressProducts.filter((p) => p.isActive)
        : products.filter((p) => p.isActive),
    [expressActive, expressProducts, products]
  );

  const featuredProducts = useMemo(() => {
    const flagged = activeProducts.filter((p) => p.isFeatured);
    const extra = activeProducts.filter((p) => !p.isFeatured);
    return [...flagged, ...extra].slice(0, 10);
  }, [activeProducts]);

  const latestProducts = useMemo(
    () =>
      [...activeProducts]
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        )
        .slice(0, 15),
    [activeProducts]
  );

  const categoryCards = useMemo(() => {
    return categories.slice(0, 4).map((cat) => {
      const catProducts = activeProducts.filter(
        (p) => p.categorySlug === cat.slug || p.categoryId === cat.id
      );
      const minPrice =
        catProducts.length > 0
          ? Math.min(...catProducts.map((p) => p.priceTk))
          : null;
      const firstImage = catProducts.find((p) => p.images.length > 0)?.images[0]
        ?.url;
      return {
        category: cat,
        count: catProducts.length,
        minPrice,
        image: cat.image || firstImage,
      };
    });
  }, [categories, activeProducts]);

  const activeBanners = useMemo(
    () => (settings?.banners ?? []).filter((b) => b.isActive && b.imageUrl),
    [settings?.banners]
  );

  const currencySymbol = settings?.currencySymbol || SITE_CONFIG.currencyLabel;

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-5 sm:px-5 lg:px-6 lg:py-6">
      <h1 className="sr-only">
        {settings?.siteName || SITE_CONFIG.name} —{" "}
        {settings?.tagline || SITE_CONFIG.tagline}
      </h1>

      {/* 3 Clickable Primary Pillars: খাদ্য, বস্ত্র, বাসস্থান */}
      <section aria-label="Main sections" className="mb-5">
        <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
          {SECTORS.map((sec) => {
            const secCats = categories.filter((c) => c.sector === sec.slug);
            const catIds = new Set(secCats.map((c) => c.id));
            const secProdCount = activeProducts.filter(
              (p) =>
                p.sector === sec.slug ||
                (p.categoryId ? catIds.has(p.categoryId) : false)
            ).length;
            return (
              <Link
                key={sec.slug}
                href={`/sector/${sec.slug}`}
                className="group flex flex-col justify-between rounded-[12px] border border-line-300 bg-surface p-3.5 transition-colors duration-150 hover:border-green-600 sm:p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-[20px] font-extrabold text-ink-900 group-hover:text-green-600 sm:text-[26px]">
                    {sec.label}
                  </span>
                  <ArrowRight
                    className="h-4 w-4 shrink-0 text-green-600 transition-transform duration-150 group-hover:translate-x-0.5 sm:h-5 sm:w-5"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-1.5 text-[12px] text-slate-600 sm:text-[13px]">
                  {secCats.length}{" "}
                  {secCats.length === 1 ? "category" : "categories"} ·{" "}
                  {secProdCount}{" "}
                  {secProdCount === 1 ? "product" : "products"}
                </p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Backend Hero / Banners from GET /api/v1/site-settings */}
      {activeBanners.length > 0 ? (
        <section aria-label="Promotional banners" className="mb-5">
          <HeroSlider banners={activeBanners} />
        </section>
      ) : settings?.heroTitle || settings?.heroImageUrl ? (
        <section
          aria-label="Storefront hero"
          className="mb-5 grid grid-cols-1 items-center gap-6 rounded-[12px] border border-line-300 bg-surface p-6 lg:grid-cols-12"
        >
          <div className="lg:col-span-7">
            {settings.heroTitle ? (
              <h2 className="text-[28px] leading-tight text-ink-900 sm:text-[36px]">
                {settings.heroTitle}
              </h2>
            ) : null}
            {settings.heroSubtitle ? (
              <p className="mt-2 text-[15px] text-slate-600">
                {settings.heroSubtitle}
              </p>
            ) : null}
            {settings.heroCtaText ? (
              <div className="mt-4">
                <Link
                  href={settings.heroCtaLink || "/category/all"}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-[8px] bg-marigold-400 px-5 text-[15px] font-semibold text-ink-900 hover:brightness-95"
                >
                  {settings.heroCtaText}
                </Link>
              </div>
            ) : null}
          </div>
          {settings.heroImageUrl ? (
            <div className="relative aspect-[16/9] overflow-hidden rounded-[8px] border border-line-300 bg-porcelain-100 lg:col-span-5">
              <Image
                src={settings.heroImageUrl}
                alt={settings.heroTitle || "Wholesale hero"}
                fill
                priority
                sizes="(max-width: 1023px) 94vw, 40vw"
                className="object-cover"
              />
            </div>
          ) : null}
        </section>
      ) : null}

      {/* Live Categories Strip from GET /api/v1/categories */}
      {categoryCards.length > 0 ? (
        <section aria-label="Categories" className="mb-6">
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 lg:grid-cols-4">
            {categoryCards.map(({ category, count, minPrice, image }) => (
              <Link
                key={category.id}
                href={`/category/${category.slug}`}
                className="group flex items-stretch overflow-hidden rounded-[12px] border border-line-300 bg-surface transition-colors duration-150 hover:border-green-600"
              >
                {image ? (
                  <div className="relative min-h-[82px] w-[72px] shrink-0 border-r border-line-300 bg-porcelain-100 sm:h-[104px] sm:w-[104px]">
                    <Image
                      src={image}
                      alt={category.name}
                      fill
                      sizes="(max-width: 639px) 72px, 104px"
                      className="object-cover"
                    />
                  </div>
                ) : null}
                <div className="flex min-w-0 flex-1 flex-col justify-center px-3 py-3 sm:px-4">
                  <p className="line-clamp-1 text-[13px] font-semibold leading-snug text-ink-900 group-hover:text-green-600 sm:text-[15px]">
                    {category.name}
                  </p>
                  <p className="mt-0.5 text-[12px] text-slate-600">
                    {minPrice !== null
                      ? `From ${formatTk(minPrice, currencySymbol)}`
                      : `${count} ${count === 1 ? "item" : "items"}`}
                  </p>
                  <span className="mt-1.5 inline-block text-[11px] font-semibold uppercase tracking-wide text-green-600 underline underline-offset-4">
                    Browse
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {/* Shipping Info Strip from GET /api/v1/site-settings */}
      {settings ? (
        <section
          aria-label="Shipping summary"
          className="mb-6 flex flex-col items-start justify-between gap-2 rounded-[12px] bg-green-600 px-5 py-3.5 text-white sm:flex-row sm:items-center"
        >
          <div className="flex items-center gap-2.5">
            <Truck className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span className="font-display text-[15px] font-extrabold uppercase tracking-wide text-white">
              {settings.siteName} Wholesale Shipping
            </span>
          </div>
          {settings.supportHours ? (
            <p className="text-[14px] text-white/90">{settings.supportHours}</p>
          ) : null}
          <span className="font-price shrink-0 text-[15px] text-white">
            SHIPPING {formatTk(settings.defaultShippingFee, currencySymbol)}
            {typeof settings.freeShippingThreshold === "number"
              ? ` · FREE OVER ${formatTk(settings.freeShippingThreshold, currencySymbol)}`
              : ""}
          </span>
        </section>
      ) : null}

      {/* Express 40km Filter Status Strip */}
      {expressActive && userLocation ? (
        <section
          aria-label="Express nearby filter"
          className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-green-600 bg-porcelain-100 px-4 py-3"
        >
          <div className="flex items-center gap-2.5 text-[14px] text-ink-900">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-green-600 text-white">
              <Zap className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="font-semibold text-ink-900">
                Express Delivery Filter Active
              </p>
              <p className="text-[12px] text-slate-600">
                Near: {formatSellerLocationText(userLocation)} · Showing{" "}
                <strong className="text-ink-900">{activeProducts.length}</strong>{" "}
                {activeProducts.length === 1 ? "product" : "products"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openLocationModal}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-[8px] border border-line-300 bg-surface px-3 text-[13px] font-semibold text-ink-900 hover:border-green-600 cursor-pointer"
            >
              <MapPin className="h-3.5 w-3.5 text-green-600" aria-hidden="true" />
              Change location
            </button>
            <button
              type="button"
              onClick={disableExpress}
              className="inline-flex min-h-[38px] items-center rounded-[8px] border border-line-300 bg-surface px-3 text-[13px] font-semibold text-brick-600 hover:border-brick-600 cursor-pointer"
            >
              Show all sellers
            </button>
          </div>
        </section>
      ) : null}

      {/* Catalog Loading / Error / Empty / Live Products */}
      {(catalogLoading && !catalogLoaded) || (expressActive && expressLoading) ? (
        <ProductGridSkeleton count={8} />
      ) : expressActive && expressError ? (
        <div className="rounded-[12px] border border-brick-600 bg-surface p-8 text-center">
          <p className="text-[16px] font-semibold text-brick-600">
            Could not filter nearby Express products
          </p>
          <p className="mt-1 text-[14px] text-slate-600">{expressError}</p>
          <Button
            variant="secondary"
            size="sm"
            onClick={disableExpress}
            className="mt-4"
          >
            Show all sellers
          </Button>
        </div>
      ) : expressActive && activeProducts.length === 0 ? (
        <div className="rounded-[12px] border border-line-300 bg-surface p-8 text-center">
          <p className="text-[17px] font-semibold text-ink-900">
            We don&apos;t operate express services in your local area
          </p>
          <p className="mt-1 text-[14px] text-slate-600">
            We&apos;ll be operating soon.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2.5">
            <Button variant="secondary" size="sm" onClick={openLocationModal}>
              Change location
            </Button>
            <Button variant="primary" size="sm" onClick={disableExpress}>
              Show all products
            </Button>
          </div>
        </div>
      ) : catalogError ? (
        <div className="rounded-[12px] border border-brick-600 bg-surface p-8 text-center">
          <p className="text-[16px] font-semibold text-brick-600">
            Could not load products from backend API
          </p>
          <p className="mt-1 text-[14px] text-slate-600">{catalogError}</p>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => fetchCatalog(true)}
            className="mt-4"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Retry
          </Button>
        </div>
      ) : activeProducts.length === 0 ? (
        <EmptyState
          title="No products published yet"
          description="Products added in the backend catalog will appear here automatically."
          actionLabel="Admin Login"
          actionHref="/admin/login"
        />
      ) : (
        <>
          {featuredProducts.length > 0 ? (
            <section
              aria-labelledby="featured-products-heading"
              className="rounded-[12px] border border-line-300 bg-surface p-4 sm:p-6"
            >
              <div className="mb-4 flex items-center justify-between gap-3 border-b border-line-300 pb-3">
                <h2
                  id="featured-products-heading"
                  className="text-[22px] text-ink-900 sm:text-[26px]"
                >
                  Catalog Highlights
                </h2>
                <Link
                  href="/category/all"
                  className="inline-flex min-h-[40px] items-center gap-1 text-[14px] font-semibold text-green-600 hover:underline"
                >
                  <span>View All</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>

              <FeaturedProductsCarousel products={featuredProducts} />
            </section>
          ) : null}

          <section aria-labelledby="latest-products-heading" className="mt-7">
            <div className="mb-4 flex items-center justify-between gap-3 border-b border-line-300 pb-3">
              <h2
                id="latest-products-heading"
                className="text-[22px] text-ink-900 sm:text-[26px]"
              >
                Latest Products
              </h2>
              <Link
                href="/category/all"
                className="inline-flex min-h-[40px] items-center gap-1 text-[14px] font-semibold text-green-600 hover:underline"
              >
                <span>Browse all ({activeProducts.length})</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {latestProducts.map((product) => (
                <ProductCard key={product.id} product={product} compact />
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
