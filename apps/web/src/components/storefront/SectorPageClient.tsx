"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { LayoutGrid } from "lucide-react";
import { ApiError, categoriesApi, productsApi } from "@/lib/api-client";
import { mapApiCategory, mapApiProduct } from "@/lib/mappers";
import { getSectorMeta, isSectorSlug, SECTORS } from "@/lib/sectors";
import { useAppDataStore } from "@/stores/appDataStore";
import type { Category, Product } from "@/lib/types";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { ProductCard } from "./ProductCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { ProductGridSkeleton } from "@/components/ui/Skeleton";

type SortOption = "newest" | "price_asc" | "price_desc";

export function SectorPageClient({ slug }: { slug: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const categoryParam = searchParams.get("category") ?? "all";

  const storeCategories = useAppDataStore((s) => s.categories);
  const storeProducts = useAppDataStore((s) => s.products);
  const catalogLoaded = useAppDataStore((s) => s.catalogLoaded);

  const sectorMeta = isSectorSlug(slug) ? getSectorMeta(slug) : undefined;

  const [sectorCategories, setSectorCategories] = useState<Category[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [sectorProducts, setSectorProducts] = useState<Product[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);

  const [sortBy, setSortBy] = useState<SortOption>("newest");
  const [inStockOnly, setInStockOnly] = useState(false);

  // Load categories belonging to this sector (live backend query, graceful fallback on 400 if ?sector= not yet on backend)
  useEffect(() => {
    if (!sectorMeta) return;
    let cancelled = false;
    setCategoriesLoading(true);

    categoriesApi
      .list({ sector: sectorMeta.slug })
      .then((raw) => {
        if (cancelled) return;
        const mapped = raw
          .filter((c) => c.isActive)
          .map((c, idx) => mapApiCategory(c, idx))
          .filter((c) => !c.sector || c.sector === sectorMeta.slug);
        setSectorCategories(mapped);
        setCategoriesLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 400) {
          setSectorCategories(
            storeCategories.filter((c) => c.sector === sectorMeta.slug)
          );
        } else {
          setSectorCategories(
            storeCategories.filter((c) => c.sector === sectorMeta.slug)
          );
        }
        setCategoriesLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [sectorMeta, storeCategories]);

  const selectedCategory = useMemo(() => {
    if (!categoryParam || categoryParam === "all") return null;
    return (
      sectorCategories.find(
        (c) => c.slug === categoryParam || c.id === categoryParam
      ) ?? null
    );
  }, [sectorCategories, categoryParam]);

  // Load products for the selected category (or all categories in this sector)
  useEffect(() => {
    if (!sectorMeta) return;
    let cancelled = false;
    setProductsLoading(true);

    const query = selectedCategory
      ? { category: selectedCategory.id, page: 1, limit: 100 }
      : { sector: sectorMeta.slug, page: 1, limit: 100 };

    productsApi
      .list(query)
      .then((res) => {
        if (cancelled) return;
        const mapped = res.items
          .filter((p) => p.isActive)
          .map((p) => mapApiProduct(p, sectorCategories));
        setSectorProducts(mapped);
        setProductsLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        // Fallback if ?sector= query param is not yet whitelisted on backend
        const catIds = new Set(sectorCategories.map((c) => c.id));
        const catSlugs = new Set(sectorCategories.map((c) => c.slug));
        const filtered = storeProducts.filter((p) => {
          if (!p.isActive) return false;
          if (selectedCategory) {
            return (
              p.categoryId === selectedCategory.id ||
              p.categorySlug === selectedCategory.slug
            );
          }
          return (
            p.sector === sectorMeta.slug ||
            (p.categoryId ? catIds.has(p.categoryId) : false) ||
            catSlugs.has(p.categorySlug)
          );
        });
        setSectorProducts(filtered);
        setProductsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [sectorMeta, selectedCategory, sectorCategories, storeProducts]);

  const visibleProducts = useMemo(() => {
    const list = sectorProducts.filter((p) => {
      if (inStockOnly && p.stockStatus === "out_of_stock") return false;
      if (selectedCategory) {
        return (
          p.categoryId === selectedCategory.id ||
          p.categorySlug === selectedCategory.slug
        );
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "price_asc") return a.priceTk - b.priceTk;
      if (sortBy === "price_desc") return b.priceTk - a.priceTk;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [sectorProducts, inStockOnly, selectedCategory, sortBy]);

  if (!sectorMeta) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-5 lg:px-6">
        <EmptyState
          title="Section not found"
          description="Choose one of the three main sections below."
          actionLabel="Back to Home"
          actionHref="/"
        >
          <div className="flex flex-wrap justify-center gap-2">
            {SECTORS.map((sec) => (
              <Link
                key={sec.slug}
                href={`/sector/${sec.slug}`}
                className="inline-flex min-h-[44px] items-center rounded-[8px] border border-line-300 bg-porcelain-100 px-4 text-[15px] font-semibold text-green-600 hover:border-green-600"
              >
                {sec.label}
              </Link>
            ))}
          </div>
        </EmptyState>
      </div>
    );
  }

  const handleSelectCategory = (catSlugOrAll: string) => {
    const nextUrl =
      catSlugOrAll === "all"
        ? `/sector/${sectorMeta.slug}`
        : `/sector/${sectorMeta.slug}?category=${encodeURIComponent(catSlugOrAll)}`;
    router.replace(nextUrl, { scroll: false });
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-5 lg:px-6 lg:py-8">
      <Breadcrumb
        items={[
          { label: "Home", href: "/" },
          {
            label: sectorMeta.label,
            href: selectedCategory ? `/sector/${sectorMeta.slug}` : undefined,
          },
          ...(selectedCategory ? [{ label: selectedCategory.name }] : []),
        ]}
      />

      {/* Top 3-Pillar Switcher: খাদ্য | বস্ত্র | বাসস্থান */}
      <div className="mb-5 grid grid-cols-3 gap-2 sm:gap-3">
        {SECTORS.map((sec) => {
          const active = sec.slug === sectorMeta.slug;
          return (
            <Link
              key={sec.slug}
              href={`/sector/${sec.slug}`}
              className={[
                "flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-[12px] border px-2.5 py-2.5 text-center transition-colors duration-150 sm:flex-row sm:gap-2 sm:px-4",
                active
                  ? "border-green-600 bg-green-600 text-white"
                  : "border-line-300 bg-surface text-ink-900 hover:border-green-600 hover:text-green-600",
              ].join(" ")}
            >
              <span className="font-bn text-[16px] font-bold leading-snug sm:text-[18px]">
                {sec.label}
              </span>
              <span
                className={[
                  "font-sans text-[11px] font-semibold leading-none sm:text-[12px]",
                  active ? "text-white/85" : "text-slate-600",
                ].join(" ")}
              >
                {sec.englishLabel}
              </span>
            </Link>
          );
        })}
      </div>

      {/* Designated Page Header + Categories On Top */}
      <section className="rounded-[12px] border border-line-300 bg-surface p-4 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line-300 pb-3">
          <div>
            <div className="flex flex-wrap items-baseline gap-2.5">
              <h1 className="font-bn text-[26px] font-bold leading-snug text-ink-900 lg:text-[34px]">
                {sectorMeta.label}
              </h1>
              <span className="font-sans text-[14px] font-semibold text-slate-600">
                {sectorMeta.englishLabel} · {sectorMeta.subtitle}
              </span>
            </div>
            <p className="mt-1 text-[14px] text-slate-600">
              Select a category below to filter products
            </p>
          </div>
          <span className="text-[13px] font-semibold text-slate-600">
            {sectorCategories.length}{" "}
            {sectorCategories.length === 1 ? "category" : "categories"}
          </span>
        </div>

        {/* Clickable Categories Row On Top */}
        {categoriesLoading && !catalogLoaded ? (
          <div className="mt-4 h-12 rounded-[8px] bg-porcelain-100 animate-skeleton" />
        ) : sectorCategories.length === 0 ? (
          <div className="mt-4 rounded-[8px] border border-line-300 bg-porcelain-100 p-4 text-[14px] text-slate-600">
            No categories assigned to{" "}
            <strong className="text-ink-900">{sectorMeta.label}</strong> yet.
          </div>
        ) : (
          <div
            role="tablist"
            aria-label={`${sectorMeta.label} categories`}
            className="mt-4 flex flex-wrap gap-2"
          >
            <button
              type="button"
              role="tab"
              aria-selected={!selectedCategory}
              onClick={() => handleSelectCategory("all")}
              className={[
                "inline-flex min-h-[44px] items-center gap-2 rounded-[8px] border px-4 text-[14px] font-semibold transition-colors duration-150 cursor-pointer",
                !selectedCategory
                  ? "border-green-600 bg-green-600 text-white"
                  : "border-line-300 bg-porcelain-100 text-ink-900 hover:border-green-600",
              ].join(" ")}
            >
              <LayoutGrid className="h-4 w-4" aria-hidden="true" />
              <span>
                All (<span className="font-bn font-semibold">{sectorMeta.label}</span>)
              </span>
            </button>

            {sectorCategories.map((cat) => {
              const active = selectedCategory?.id === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleSelectCategory(cat.slug)}
                  className={[
                    "inline-flex min-h-[44px] items-center rounded-[8px] border px-4 text-[14px] font-semibold transition-colors duration-150 cursor-pointer",
                    active
                      ? "border-green-600 bg-green-600 text-white"
                      : "border-line-300 bg-surface text-ink-900 hover:border-green-600 hover:bg-porcelain-100",
                  ].join(" ")}
                >
                  {cat.name}
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Filter/Sort Toolbar + Products Below */}
      <section className="mt-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-2.5">
            <h2 className="text-[20px] text-ink-900 sm:text-[24px]">
              {selectedCategory ? (
                selectedCategory.name
              ) : (
                <>
                  All{" "}
                  <span className="font-bn font-bold">{sectorMeta.label}</span>
                </>
              )}
            </h2>
            <span className="text-[14px] text-slate-600">
              ({visibleProducts.length}{" "}
              {visibleProducts.length === 1 ? "product" : "products"})
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="flex min-h-[40px] cursor-pointer items-center gap-2 rounded-[8px] border border-line-300 bg-surface px-3 text-[13px] font-semibold text-ink-900">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => setInStockOnly(e.target.checked)}
                className="h-4 w-4 accent-green-600"
              />
              <span>In stock only</span>
            </label>

            <select
              aria-label="Sort products"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="min-h-[40px] rounded-[8px] border border-line-300 bg-surface px-3 text-[14px] font-semibold text-ink-900"
            >
              <option value="newest">Sort: Newest</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>
        </div>

        {productsLoading ? (
          <ProductGridSkeleton count={8} />
        ) : visibleProducts.length === 0 ? (
          <EmptyState
            title="No products found"
            description={
              selectedCategory
                ? `No products are currently listed under "${selectedCategory.name}".`
                : `No products are currently listed under ${sectorMeta.label}.`
            }
            actionLabel={selectedCategory ? `Show all ${sectorMeta.label}` : "Browse all products"}
            onAction={selectedCategory ? () => handleSelectCategory("all") : undefined}
            actionHref={selectedCategory ? undefined : "/category/all"}
          />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
            {visibleProducts.map((product, idx) => (
              <ProductCard
                key={product.id}
                product={product}
                priority={idx < 2}
                compact
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
