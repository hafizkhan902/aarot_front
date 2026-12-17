"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Copy, ShieldCheck, Truck } from "lucide-react";
import { useAppDataStore } from "@/stores/appDataStore";
import { useCartStore } from "@/stores/cartStore";
import { useSiteSettingsStore } from "@/stores/siteSettingsStore";
import { useToastStore } from "@/stores/toastStore";
import { productsApi } from "@/lib/api-client";
import type { PriceQuoteResponse } from "@/lib/api-types";
import { mapApiProduct, resolveLocalTierPrice } from "@/lib/mappers";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { SaleBadge, StockBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { QuantityStepper } from "@/components/ui/QuantityStepper";
import { EmptyState } from "@/components/ui/EmptyState";
import { ProductGallery } from "./ProductGallery";
import { ProductCard } from "./ProductCard";
import { buildWhatsAppUrl, formatTk } from "@/lib/format";
import { trackAddToCart, trackViewContent } from "@/lib/analytics";
import type { Product } from "@/lib/types";

export function ProductDetailClient({ slug }: { slug: string }) {
  const products = useAppDataStore((s) => s.products);
  const categories = useAppDataStore((s) => s.categories);
  const catalogLoaded = useAppDataStore((s) => s.catalogLoaded);
  const addItem = useCartStore((s) => s.addItem);
  const openDrawer = useCartStore((s) => s.openDrawer);
  const settings = useSiteSettingsStore((s) => s.settings);
  const showToast = useToastStore((s) => s.showToast);

  const matched = products.find(
    (p) => (p.slug === slug || p.id === slug) && p.isActive
  );
  const [liveProduct, setLiveProduct] = useState<Product | null>(null);
  const [fetchingProduct, setFetchingProduct] = useState(false);
  const product = liveProduct ?? matched;

  const [selectedVariantId, setSelectedVariantId] = useState<string | undefined>(
    () => product?.variants?.[0]?.id
  );
  const [quantity, setQuantity] = useState<number>(
    () => product?.minOrderQty ?? 1
  );
  const [quote, setQuote] = useState<PriceQuoteResponse | null>(null);

  useEffect(() => {
    const targetId = matched?.id ?? (/^[0-9a-fA-F]{24}$/.test(slug) ? slug : null);
    let cancelled = false;

    async function loadLive() {
      setFetchingProduct(true);
      try {
        let raw = null;
        if (targetId && /^[0-9a-fA-F]{24}$/.test(targetId)) {
          raw = await productsApi.getById(targetId);
        } else {
          const res = await productsApi.list({ search: slug, limit: 20 });
          raw = res.items.find((p) => p.slug === slug) ?? null;
        }
        if (!cancelled && raw) {
          const mapped = mapApiProduct(raw, categories);
          setLiveProduct(mapped);
          setQuantity((q) => Math.max(mapped.minOrderQty ?? 1, q));
        }
      } catch {
        // fallback to store product if already loaded
      } finally {
        if (!cancelled) setFetchingProduct(false);
      }
    }

    loadLive();
    return () => {
      cancelled = true;
    };
  }, [matched?.id, slug, categories]);

  const productId = product?.id;

  useEffect(() => {
    if (!productId || !/^[0-9a-fA-F]{24}$/.test(productId)) return;
    let cancelled = false;
    productsApi
      .getQuote(productId, quantity)
      .then((res) => {
        if (!cancelled) setQuote(res);
      })
      .catch(() => {
        // ignore quote failure; fallback to local tier calculation
      });
    return () => {
      cancelled = true;
    };
  }, [productId, quantity]);

  useEffect(() => {
    if (!product) return;
    trackViewContent({
      id: product.id,
      name: product.name,
      category: product.categoryName,
      priceTk: product.priceTk,
    });
  }, [product]);

  if (!product && (!catalogLoaded || fetchingProduct)) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-5 lg:px-6">
        <div className="h-96 rounded-[12px] border border-line-300 bg-surface animate-skeleton" />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-5 lg:px-6">
        <EmptyState
          title="Product not found"
          description="This item may have been removed or is no longer available."
          actionLabel="Browse all products"
          actionHref="/category/all"
        />
      </div>
    );
  }

  const selectedVariant = product.variants?.find(
    (v) => v.id === selectedVariantId
  );
  const localTier = resolveLocalTierPrice(
    product.priceTk,
    product.pricingTiers,
    quantity
  );
  const activePriceTk =
    selectedVariant?.priceOverrideTk ??
    quote?.unitPrice ??
    localTier.unitPrice;
  const activeStock = selectedVariant?.stockStatus ?? product.stockStatus;
  const isOutOfStock = activeStock === "out_of_stock";
  const isOnSale =
    typeof product.compareAtPriceTk === "number" &&
    product.compareAtPriceTk > activePriceTk;
  const minQty = product.minOrderQty ?? 1;
  const stepQty = product.orderIncrement ?? 1;
  const currencySymbol = settings?.currencySymbol || "Tk";

  const sameCategoryRelated = products.filter(
    (p) =>
      p.isActive &&
      p.id !== product.id &&
      p.categorySlug === product.categorySlug
  );
  const otherRelated = products.filter(
    (p) =>
      p.isActive &&
      p.id !== product.id &&
      p.categorySlug !== product.categorySlug
  );
  const fallbackRelated = [...sameCategoryRelated, ...otherRelated].slice(0, 5);

  const restockWhatsAppUrl = buildWhatsAppUrl(
    settings?.socialLinks?.whatsapp,
    `Hello ${settings?.siteName || "Aarot"}, please let me know when "${product.name}" (SKU: ${product.sku || product.id}) is back in stock.`
  );

  const handleAddToCart = async () => {
    if (isOutOfStock) return;
    await addItem({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      image: product.images[0]?.url || "",
      variantId: selectedVariant?.id,
      variantLabel: selectedVariant?.label,
      unit: product.unit,
      packSize: product.packSize,
      orderIncrement: stepQty,
      stockQuantity: product.stockQuantity,
      unitPriceTk: activePriceTk,
      baseUnitPriceTk: product.priceTk,
      codAdvancePercent: product.codAdvancePercent ?? 0,
      quantity,
      minOrderQty: minQty,
    });
    trackAddToCart({
      id: product.id,
      name: product.name,
      priceTk: activePriceTk,
      quantity,
    });
    showToast(`Added ${quantity} × ${product.name} to cart`);
    openDrawer();
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast("Product link copied");
    } catch {
      showToast("Could not copy link", "error");
    }
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-5 lg:px-6 lg:py-8">
      <Breadcrumb
        items={[
          { label: "Home", href: "/" },
          { label: product.categoryName, href: `/category/${product.categorySlug}` },
          { label: product.name },
        ]}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
        <div className="lg:col-span-6">
          <ProductGallery images={product.images} />
        </div>

        <div className="flex flex-col gap-5 lg:col-span-6">
          <div className="rounded-[12px] border border-line-300 bg-surface p-5 sm:p-6">
            <div className="flex flex-wrap items-center gap-2">
              <StockBadge status={activeStock} />
              {isOnSale ? <SaleBadge /> : null}
              {product.sku ? (
                <span className="text-[13px] text-slate-600">
                  SKU: <strong className="font-semibold text-ink-900">{product.sku}</strong>
                </span>
              ) : null}
            </div>

            <h1 className="mt-3 text-[26px] leading-[1.2] text-ink-900 sm:text-[32px]">
              {product.name}
            </h1>

            <div className="mt-3 flex flex-wrap items-baseline gap-3">
              <span className="font-price text-[24px] text-ink-900 sm:text-[28px]">
                {formatTk(activePriceTk, currencySymbol)}
              </span>
              {product.unit ? (
                <span className="text-[14px] text-slate-600">
                  / {product.unit}
                </span>
              ) : null}
              {activePriceTk < product.priceTk ? (
                <span className="text-[15px] text-slate-600 line-through">
                  {formatTk(product.priceTk, currencySymbol)}
                </span>
              ) : isOnSale && product.compareAtPriceTk ? (
                <span className="text-[16px] text-slate-600 line-through">
                  {formatTk(product.compareAtPriceTk, currencySymbol)}
                </span>
              ) : null}
            </div>

            {quote && quote.totalSavings > 0 ? (
              <p className="mt-1 text-[13px] font-semibold text-green-600">
                Tier discount applied: saving{" "}
                {formatTk(quote.totalSavings, currencySymbol)} total
              </p>
            ) : null}

            {product.shortDescription ? (
              <p className="mt-3 text-[15px] leading-relaxed text-slate-600">
                {product.shortDescription}
              </p>
            ) : null}

            {product.pricingTiers && product.pricingTiers.length > 0 ? (
              <div className="mt-4 rounded-[8px] border border-line-300 bg-porcelain-100 p-3">
                <p className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-slate-600">
                  Wholesale Pricing Tiers
                </p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {product.pricingTiers.map((tier, idx) => {
                    const isApplied =
                      quantity >= tier.minQuantity &&
                      (tier.maxQuantity == null || quantity <= tier.maxQuantity);
                    return (
                      <div
                        key={idx}
                        className={[
                          "rounded-[6px] border px-2.5 py-2 text-[13px]",
                          isApplied
                            ? "border-green-600 bg-surface font-semibold text-green-600"
                            : "border-line-300 bg-surface text-ink-900",
                        ].join(" ")}
                      >
                        <p>
                          {tier.minQuantity}
                          {tier.maxQuantity ? `–${tier.maxQuantity}` : "+"}{" "}
                          {product.unit || "units"}
                        </p>
                        <p className="font-price text-[15px]">
                          {formatTk(tier.unitPrice, currencySymbol)}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {product.variants && product.variants.length > 0 ? (
              <div className="mt-5 border-t border-line-300 pt-4">
                <p className="mb-2 text-[14px] font-semibold text-ink-900">
                  Select {product.variants[0].type === "color" ? "color" : "size / pack"}:
                </p>
                <div className="flex flex-wrap gap-2">
                  {product.variants.map((variant) => {
                    const isSelected = variant.id === selectedVariant?.id;
                    const oos = variant.stockStatus === "out_of_stock";
                    return (
                      <button
                        key={variant.id}
                        type="button"
                        onClick={() => setSelectedVariantId(variant.id)}
                        aria-pressed={isSelected}
                        className={[
                          "min-h-[44px] rounded-[8px] border px-3.5 py-2 text-[14px] font-semibold transition-colors duration-150 cursor-pointer",
                          isSelected
                            ? "border-green-600 bg-green-600 text-white"
                            : oos
                              ? "border-line-300 bg-porcelain-100 text-slate-600 line-through"
                              : "border-line-300 bg-surface text-ink-900 hover:border-green-600",
                        ].join(" ")}
                      >
                        {variant.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {minQty > 1 || stepQty > 1 || product.bulkPriceNote ? (
              <div className="mt-4 rounded-[8px] border border-line-300 bg-porcelain-100 px-3.5 py-2.5 text-[13px] text-ink-900">
                {minQty > 1 ? (
                  <p className="font-semibold">
                    Minimum order quantity: {minQty} {product.unit || "units"}
                    {stepQty > 1 ? ` (step by ${stepQty})` : ""}
                  </p>
                ) : null}
                {product.bulkPriceNote ? (
                  <p className="text-slate-600">{product.bulkPriceNote}</p>
                ) : null}
              </div>
            ) : null}

            <div className="mt-5 border-t border-line-300 pt-5">
              {isOutOfStock ? (
                <div className="rounded-[8px] border border-brick-600/40 bg-porcelain-100 p-4">
                  <p className="text-[15px] font-semibold text-brick-600">
                    Currently out of stock
                  </p>
                  <p className="mt-1 text-[14px] text-slate-600">
                    {typeof product.stockQuantity === "number"
                      ? `Available stock: ${product.stockQuantity} ${product.unit || "units"}.`
                      : "Please check back later or contact support."}
                  </p>
                  {restockWhatsAppUrl ? (
                    <a
                      href={restockWhatsAppUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 inline-block text-[13px] font-semibold text-green-600 hover:underline"
                    >
                      Ask about restock on WhatsApp
                    </a>
                  ) : null}
                </div>
              ) : (
                <div className="flex items-center gap-2.5 sm:gap-3">
                  <div className="shrink-0">
                    <QuantityStepper
                      value={quantity}
                      min={minQty}
                      max={product.stockQuantity ?? 9999}
                      step={stepQty}
                      onChange={setQuantity}
                      label="Product quantity"
                    />
                  </div>
                  <Button
                    variant="primary"
                    onClick={handleAddToCart}
                    className="min-w-0 flex-1 px-3 text-[14px] sm:px-5 sm:text-[16px]"
                  >
                    <span className="truncate">
                      Add to Cart —{" "}
                      {formatTk(
                        quote?.lineTotal ?? activePriceTk * quantity,
                        currencySymbol
                      )}
                    </span>
                  </Button>
                </div>
              )}

              <div className="mt-3 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[8px] px-2 text-[14px] font-semibold text-green-600 hover:underline cursor-pointer"
                >
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  Copy product link
                </button>
                <Link
                  href="/help#delivery"
                  className="inline-flex min-h-[44px] items-center text-[13px] text-slate-600 hover:text-green-600 hover:underline"
                >
                  Shipping &amp; policies
                </Link>
              </div>
            </div>
          </div>

          {settings ? (
            <div className="rounded-[12px] border border-line-300 bg-surface p-5">
              <div className="flex flex-col gap-3 text-[14px]">
                <div className="flex items-start gap-2.5">
                  <Truck
                    className="mt-0.5 h-4 w-4 shrink-0 text-green-600"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-semibold text-ink-900">
                      Wholesale Shipping
                    </p>
                    <p className="text-slate-600">
                      Standard shipping:{" "}
                      {formatTk(settings.defaultShippingFee, currencySymbol)}
                      {typeof settings.freeShippingThreshold === "number"
                        ? ` (free over ${formatTk(settings.freeShippingThreshold, currencySymbol)})`
                        : ""}
                      .
                    </p>
                  </div>
                </div>

                {product.warrantyNote ? (
                  <div className="flex items-start gap-2.5 border-t border-line-300 pt-3">
                    <ShieldCheck
                      className="mt-0.5 h-4 w-4 shrink-0 text-green-600"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="font-semibold text-ink-900">Warranty</p>
                      <p className="text-slate-600">{product.warrantyNote}</p>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}

          {product.specs.length > 0 ? (
            <div className="rounded-[12px] border border-line-300 bg-surface p-5">
              <h2 className="text-[20px] text-ink-900">Specifications</h2>
              <dl className="mt-3 divide-y divide-line-300 border-t border-line-300 text-[14px]">
                {product.specs.map((spec) => (
                  <div
                    key={spec.label}
                    className="grid grid-cols-3 gap-3 py-2.5"
                  >
                    <dt className="text-slate-600">{spec.label}</dt>
                    <dd className="col-span-2 font-semibold text-ink-900">
                      {spec.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          ) : null}
        </div>
      </div>

      {fallbackRelated.length > 0 ? (
        <section className="mt-10 border-t border-line-300 pt-8">
          <h2 className="mb-4 text-[22px] text-ink-900 lg:text-[28px]">
            Related products
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {fallbackRelated.map((item) => (
              <ProductCard key={item.id} product={item} compact />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
