"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, MapPin, RefreshCw, Zap } from "lucide-react";
import { useAppDataStore } from "@/stores/appDataStore";
import { EXPRESS_RADIUS_KM, useExpressStore } from "@/stores/expressStore";
import { useSiteSettingsStore } from "@/stores/siteSettingsStore";
import { bannersApi, productsApi } from "@/lib/api-client";
import type { PromotionalBanner } from "@/lib/api-types";
import { mapApiProduct } from "@/lib/mappers";
import type { Product } from "@/lib/types";
import { useMounted } from "@/lib/useMounted";
import { ProductCard } from "./ProductCard";
import { HeroSlider, type BannerSlide } from "./HeroSlider";
import { ProductGridSkeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Button";
import { formatSellerLocationText } from "@/components/ui/OsmLocationPicker";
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
  const [expressState, setExpressState] = useState<{
    key: string;
    items: Product[];
    error: string;
  }>({ key: "", items: [], error: "" });

  const [liveBanners, setLiveBanners] = useState<PromotionalBanner[]>([]);
  const [bannersLoaded, setBannersLoaded] = useState(false);

  // Fetch promotional banners on mount and keep fresh in real time on focus / visibility / interval
  useEffect(() => {
    let cancelled = false;

    const refreshBanners = () => {
      bannersApi
        .list("home_hero")
        .then((items) => {
          if (cancelled) return;
          setLiveBanners(items);
          setBannersLoaded(true);
        })
        .catch(() => {
          if (cancelled) return;
          setBannersLoaded(true);
        });
    };

    refreshBanners();

    const onFocusOrVisible = () => {
      if (document.visibilityState === "visible") {
        refreshBanners();
      }
    };

    window.addEventListener("focus", onFocusOrVisible);
    document.addEventListener("visibilitychange", onFocusOrVisible);
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        refreshBanners();
      }
    }, 30000);

    return () => {
      cancelled = true;
      window.removeEventListener("focus", onFocusOrVisible);
      document.removeEventListener("visibilitychange", onFocusOrVisible);
      window.clearInterval(interval);
    };
  }, []);

  const locationKey =
    expressActive && userLocation
      ? `${userLocation.latitude}:${userLocation.longitude}`
      : "";

  useEffect(() => {
    if (!locationKey || !userLocation) return;

    let cancelled = false;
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
        setExpressState({
          key: locationKey,
          items: res.items.map((p) => mapApiProduct(p, categories)),
          error: "",
        });
      })
      .catch((err) => {
        if (cancelled) return;
        setExpressState({
          key: locationKey,
          items: [],
          error:
            err instanceof Error
              ? err.message
              : "Failed to filter nearby Express products.",
        });
      });

    return () => {
      cancelled = true;
    };
  }, [locationKey, userLocation, categories]);

  const expressLoading = Boolean(locationKey && expressState.key !== locationKey);
  const expressError =
    locationKey && expressState.key === locationKey ? expressState.error : "";

  const activeProducts = useMemo(
    () =>
      expressActive
        ? expressState.items.filter((p) => p.isActive)
        : products.filter((p) => p.isActive),
    [expressActive, expressState.items, products]
  );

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

  const activeBanners: BannerSlide[] = useMemo(() => {
    if (liveBanners.length > 0) {
      return liveBanners
        .filter((b) => b.isActive)
        .flatMap((banner) => {
          const slideUrls =
            Array.isArray(banner.images) && banner.images.length > 0
              ? banner.images.filter(Boolean)
              : banner.imageUrl
                ? [banner.imageUrl]
                : [];
          return slideUrls.map((imageUrl, slideIdx) => ({
            _id: `${banner._id}-${slideIdx}`,
            title: banner.title,
            subtitle: banner.subtitle,
            imageUrl,
            linkUrl: banner.linkUrl,
            ctaText: banner.ctaText,
            isActive: banner.isActive,
          }));
        });
    }
    return (settings?.banners ?? []).filter((b) => b.isActive && b.imageUrl);
  }, [liveBanners, settings?.banners]);

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-5 sm:px-5 lg:px-6 lg:py-6">
      <h1 className="sr-only">
        {settings?.siteName || SITE_CONFIG.name} —{" "}
        {settings?.tagline || SITE_CONFIG.tagline}
      </h1>

      {/* 1. Real-Time Promotional Banner Spot */}
      <section aria-label="Promotional banners" className="mb-5">
        {!bannersLoaded && activeBanners.length === 0 ? (
          <div className="aspect-[16/7] min-h-[180px] w-full animate-skeleton rounded-[12px] border border-line-300 bg-surface lg:aspect-auto lg:h-[360px]" />
        ) : activeBanners.length > 0 ? (
          <HeroSlider banners={activeBanners} />
        ) : (
          <div className="grid grid-cols-1 items-center gap-5 rounded-[12px] border border-line-300 bg-surface p-5 sm:p-7 lg:grid-cols-12">
            <div className={settings?.heroImageUrl ? "lg:col-span-7" : "lg:col-span-12"}>
              <h2 className="text-[24px] leading-tight text-ink-900 sm:text-[32px]">
                {settings?.heroTitle ||
                  settings?.siteName ||
                  SITE_CONFIG.name}
              </h2>
              <p className="mt-1.5 text-[14px] text-slate-600 sm:text-[15px]">
                {settings?.heroSubtitle ||
                  settings?.tagline ||
                  SITE_CONFIG.tagline}
              </p>
              {settings?.heroCtaText ? (
                <div className="mt-4">
                  <Link
                    href={settings.heroCtaLink || "/category/all"}
                    className="inline-flex min-h-[42px] items-center justify-center rounded-[8px] bg-marigold-400 px-5 text-[14px] font-semibold text-ink-900 hover:brightness-95"
                  >
                    {settings.heroCtaText}
                  </Link>
                </div>
              ) : null}
            </div>
            {settings?.heroImageUrl ? (
              <div className="relative aspect-[16/9] overflow-hidden rounded-[8px] border border-line-300 bg-porcelain-100 lg:col-span-5">
                <Image
                  src={settings.heroImageUrl}
                  alt={settings.heroTitle || "Promotional banner"}
                  fill
                  priority
                  sizes="(max-width: 1023px) 94vw, 40vw"
                  className="object-cover"
                />
              </div>
            ) : null}
          </div>
        )}
      </section>

      {/* 2. Three Primary Sections: খাদ্য, বস্ত্র, বাসস্থান */}
      <section aria-label="Main sections" className="mb-6">
        <div className="grid grid-cols-3 gap-2 sm:gap-3.5">
          {SECTORS.map((sec) => (
            <Link
              key={sec.slug}
              href={`/sector/${sec.slug}`}
              className="group flex items-center justify-between gap-2 rounded-[12px] border border-line-300 bg-surface px-3 py-3 transition-colors duration-150 hover:border-green-600 sm:px-5 sm:py-4"
            >
              <div className="min-w-0">
                <span className="font-bn block truncate text-[16px] font-bold text-ink-900 group-hover:text-green-600 sm:text-[21px]">
                  {sec.label}
                </span>
                <span className="mt-0.5 block truncate font-sans text-[11px] font-semibold text-slate-600 sm:text-[12px]">
                  <span className="sm:hidden">{sec.englishLabel}</span>
                  <span className="hidden sm:inline">
                    {sec.englishLabel} · {sec.subtitle}
                  </span>
                </span>
              </div>
              <span
                className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border border-line-300 bg-porcelain-100 text-green-600 transition-colors duration-150 group-hover:border-green-600 group-hover:bg-green-600 group-hover:text-white sm:inline-flex"
                aria-hidden="true"
              >
                <ArrowRight className="h-4 w-4" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Express Nearby Filter Status Strip (shown only when Express is toggled on) */}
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
                Express Delivery Active
              </p>
              <p className="text-[12px] text-slate-600">
                Near: {formatSellerLocationText(userLocation)} ·{" "}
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

      {/* 3. Live Wholesale Products Grid */}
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
          description="Products added in the catalog will appear here automatically."
          actionLabel="Refresh Catalog"
          onAction={() => fetchCatalog(true)}
        />
      ) : (
        <section aria-labelledby="latest-products-heading">
          <div className="mb-4 flex items-center justify-between gap-3 border-b border-line-300 pb-3">
            <h2
              id="latest-products-heading"
              className="text-[22px] text-ink-900 sm:text-[26px]"
            >
              Wholesale Catalog
            </h2>
            <Link
              href="/category/all"
              className="inline-flex min-h-[40px] items-center gap-1 text-[14px] font-semibold text-green-600 hover:underline"
            >
              <span>Browse all</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {latestProducts.map((product) => (
              <ProductCard key={product.id} product={product} compact />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
