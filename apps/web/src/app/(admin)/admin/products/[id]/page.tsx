"use client";

import React, { use, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAccessToken, useIsAdmin } from "@/stores/authStore";
import { useAppDataStore } from "@/stores/appDataStore";
import { useToastStore } from "@/stores/toastStore";
import {
  ApiError,
  adminCategoriesApi,
  adminProductsApi,
  adminSellersApi,
} from "@/lib/api-client";
import type {
  ApiCategory,
  ApiSeller,
  CreateProductDto,
  MarginType,
  PricingTierDto,
  SeoMetadata,
} from "@/lib/api-types";
import { resolveApiCategorySector } from "@/lib/mappers";
import { isSectorSlug, SECTORS, type SectorSlug } from "@/lib/sectors";
import { useMounted } from "@/lib/useMounted";
import { Button } from "@/components/ui/Button";
import { Input, Select, Textarea } from "@/components/ui/Input";
import { ProductImageUploader } from "@/components/ui/ProductImageUploader";
import {
  cleanSeoMetadataPayload,
  SeoMetadataFields,
} from "@/components/admin/SeoMetadataFields";
import { useSiteSettingsStore } from "@/stores/siteSettingsStore";

export default function AdminProductEditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const hydrated = useMounted();
  const accessToken = useAccessToken();
  const isAdmin = useIsAdmin();
  const fetchCatalog = useAppDataStore((s) => s.fetchCatalog);
  const siteSettings = useSiteSettingsStore((s) => s.settings);
  const showToast = useToastStore((s) => s.showToast);

  const isNew = id === "new";

  const [categories, setCategories] = useState<ApiCategory[]>([]);
  const [sellers, setSellers] = useState<ApiSeller[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [sector, setSector] = useState<SectorSlug>("khaddo");
  const [sku, setSku] = useState("");
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [unit, setUnit] = useState("piece");
  const [packSize, setPackSize] = useState("1");
  const [moq, setMoq] = useState("1");
  const [orderIncrement, setOrderIncrement] = useState("1");
  const [basePrice, setBasePrice] = useState("");
  const [codAdvancePercent, setCodAdvancePercent] = useState("");
  const [stockQuantity, setStockQuantity] = useState("0");
  const [tiersText, setTiersText] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [tagsText, setTagsText] = useState("");
  const [sellerId, setSellerId] = useState("");
  const [sellerSku, setSellerSku] = useState("");
  const [costPrice, setCostPrice] = useState("");
  const [marginType, setMarginType] = useState<MarginType>("flat");
  const [marginValue, setMarginValue] = useState("");
  const [internalNotes, setInternalNotes] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [seo, setSeo] = useState<SeoMetadata>({});

  useEffect(() => {
    if (!hydrated) return;
    if (!accessToken || !isAdmin) {
      router.replace("/account/login");
      return;
    }

    let cancelled = false;
    async function load() {
      if (!accessToken) return;
      setLoading(true);
      try {
        const [cats, sellersRes, prod] = await Promise.all([
          adminCategoriesApi.list(accessToken, { includeInactive: "true" }),
          adminSellersApi.list(accessToken, { page: 1, limit: 100 }),
          isNew
            ? Promise.resolve(null)
            : adminProductsApi.getById(accessToken, id),
        ]);
        if (cancelled) return;
        setCategories(cats);
        setSellers(sellersRes.items);

        if (prod) {
          const prodCatId =
            typeof prod.category === "object" && prod.category
              ? prod.category._id
              : String(prod.category ?? "");
          const matchedCat = cats.find((c) => c._id === prodCatId);
          const resolvedSector =
            (prod.sector && isSectorSlug(prod.sector)
              ? prod.sector
              : undefined) ??
            (matchedCat ? resolveApiCategorySector(matchedCat) : undefined) ??
            "khaddo";

          setSector(resolvedSector);
          setSku(prod.sku);
          setName(prod.name);
          setSlug(prod.slug);
          setDescription(prod.description ?? "");
          setCategoryId(prodCatId);
          setUnit(prod.unit);
          setPackSize(String(prod.packSize));
          setMoq(String(prod.moq));
          setOrderIncrement(String(prod.orderIncrement));
          setBasePrice(String(prod.basePrice));
          setCodAdvancePercent(
            typeof prod.codAdvancePercent === "number" &&
              prod.codAdvancePercent > 0
              ? String(prod.codAdvancePercent)
              : ""
          );
          setStockQuantity(String(prod.stockQuantity));
          setTiersText(
            (prod.pricingTiers ?? [])
              .map(
                (t) =>
                  `${t.minQuantity}:${t.maxQuantity ?? ""}:${t.unitPrice}`
              )
              .join("\n")
          );
          setImages(prod.images ?? []);
          setTagsText((prod.tags ?? []).join(", "));
          setSellerId(
            prod.seller && typeof prod.seller === "object"
              ? prod.seller._id
              : ""
          );
          setSellerSku(prod.sellerSku ?? "");
          setCostPrice(
            typeof prod.costPrice === "number" ? String(prod.costPrice) : ""
          );
          setMarginType(prod.marginType === "percent" ? "percent" : "flat");
          setMarginValue(
            typeof prod.marginValue === "number" && prod.marginValue > 0
              ? String(prod.marginValue)
              : ""
          );
          setInternalNotes(prod.internalNotes ?? "");
          setIsActive(prod.isActive);
          setSeo(prod.seo ?? {});
        } else {
          const defaultCat =
            cats.find((c) => resolveApiCategorySector(c) === "khaddo") ??
            cats[0];
          if (defaultCat) {
            setCategoryId(defaultCat._id);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof ApiError ? err.message : "Failed to load product data."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [hydrated, accessToken, isAdmin, id, isNew, router]);

  // Filter categories to match selected Sector (also show unassigned categories so admins aren't blocked during migration)
  const sectorFilteredCategories = useMemo(() => {
    const exact = categories.filter(
      (c) => resolveApiCategorySector(c) === sector
    );
    const unassigned = categories.filter((c) => !resolveApiCategorySector(c));
    return exact.length > 0 ? [...exact, ...unassigned] : categories;
  }, [categories, sector]);

  const handleSectorChange = (nextSector: SectorSlug) => {
    setSector(nextSector);
    const firstMatch = categories.find(
      (c) => resolveApiCategorySector(c) === nextSector
    );
    if (firstMatch) {
      setCategoryId(firstMatch._id);
    } else if (
      !categories.some(
        (c) => c._id === categoryId && !resolveApiCategorySector(c)
      )
    ) {
      setCategoryId(categories[0]?._id ?? "");
    }
  };

  if (!hydrated || !accessToken || !isAdmin) return null;

  const parsePricingTiers = (): PricingTierDto[] => {
    return tiersText
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .map((line) => {
        const [minStr, maxStr, priceStr] = line.split(":");
        const minQuantity = Number(minStr);
        const maxQuantity = maxStr?.trim() ? Number(maxStr) : undefined;
        const unitPrice = Number(priceStr);
        return { minQuantity, maxQuantity, unitPrice };
      })
      .filter(
        (t) =>
          !Number.isNaN(t.minQuantity) &&
          t.minQuantity >= 1 &&
          !Number.isNaN(t.unitPrice) &&
          t.unitPrice >= 0
      );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const numBasePrice = Number(basePrice);
    const numMoq = Number(moq);
    const numStock = Number(stockQuantity);
    if (!sku.trim() || !name.trim() || !categoryId || Number.isNaN(numBasePrice)) {
      setError("SKU, name, section/category, and base price are required.");
      return;
    }

    const dto: CreateProductDto = {
      sku: sku.trim(),
      name: name.trim(),
      sector,
      ...(slug.trim() ? { slug: slug.trim() } : {}),
      ...(description.trim() ? { description: description.trim() } : {}),
      category: categoryId,
      ...(unit.trim() ? { unit: unit.trim() } : {}),
      packSize: Math.max(1, Number(packSize) || 1),
      moq: Math.max(1, numMoq || 1),
      orderIncrement: Math.max(1, Number(orderIncrement) || 1),
      basePrice: Math.max(0, numBasePrice),
      codAdvancePercent:
        codAdvancePercent.trim() !== "" && !Number.isNaN(Number(codAdvancePercent))
          ? Math.min(100, Math.max(0, Number(codAdvancePercent)))
          : 0,
      pricingTiers: parsePricingTiers(),
      stockQuantity: Math.max(0, numStock || 0),
      images,
      tags: tagsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      isActive,
      seo: cleanSeoMetadataPayload(seo),
      ...(sellerId ? { seller: sellerId } : {}),
      ...(sellerSku.trim() ? { sellerSku: sellerSku.trim() } : {}),
      ...(costPrice.trim() && !Number.isNaN(Number(costPrice))
        ? { costPrice: Math.max(0, Number(costPrice)) }
        : {}),
      ...(marginValue.trim() && !Number.isNaN(Number(marginValue)) && Number(marginValue) > 0
        ? { marginType, marginValue: Math.max(0, Number(marginValue)) }
        : { marginType, marginValue: 0 }),
      ...(internalNotes.trim() ? { internalNotes: internalNotes.trim() } : {}),
    };

    setSaving(true);
    try {
      if (isNew) {
        await adminProductsApi.create(accessToken, dto);
        showToast("Product created");
      } else {
        await adminProductsApi.patch(accessToken, id, dto);
        showToast("Product updated");
      }
      fetchCatalog(true);
      router.push("/admin/products");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to save product.");
    } finally {
      setSaving(false);
    }
  };

  const hasExactSectorCategories = categories.some(
    (c) => resolveApiCategorySector(c) === sector
  );

  return (
    <div className="mx-auto max-w-[860px] px-4 py-6 sm:px-5 lg:py-8">
      <div className="mb-5 flex items-center justify-between gap-3">
        <h1 className="text-[26px] text-ink-900 sm:text-[32px]">
          {isNew ? "Add new product" : "Edit product"}
        </h1>
        <Link
          href="/admin/products"
          className="text-[14px] font-semibold text-green-600 hover:underline"
        >
          ← Back to products
        </Link>
      </div>

      {error ? (
        <div
          role="alert"
          className="mb-4 rounded-[8px] border border-brick-600 bg-surface p-3 text-[14px] font-semibold text-brick-600"
        >
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="h-64 rounded-[12px] border border-line-300 bg-surface animate-skeleton" />
      ) : (
        <form
          onSubmit={handleSave}
          className="flex flex-col gap-6 rounded-[12px] border border-line-300 bg-surface p-5 sm:p-6"
        >
          {/* Step 1: Structured Section -> Category Placement */}
          <div className="rounded-[8px] border border-line-300 bg-porcelain-100 p-4">
            <h2 className="text-[16px] text-ink-900">
              1. Structure &amp; Placement (খাদ্য / বস্ত্র / বাসস্থান → Category)
            </h2>
            <p className="mt-1 text-[13px] text-slate-600">
              Choose the primary section first, then pick a category under it.
            </p>

            <div className="mt-3 grid grid-cols-3 gap-2">
              {SECTORS.map((sec) => {
                const active = sector === sec.slug;
                return (
                  <button
                    key={sec.slug}
                    type="button"
                    onClick={() => handleSectorChange(sec.slug)}
                    className={[
                      "min-h-[44px] rounded-[8px] border px-3 text-[15px] font-bold transition-colors duration-150 cursor-pointer",
                      active
                        ? "border-green-600 bg-green-600 text-white"
                        : "border-line-300 bg-surface text-ink-900 hover:border-green-600",
                    ].join(" ")}
                  >
                    {sec.label}
                  </button>
                );
              })}
            </div>

            <div className="mt-4">
              <Select
                id="prod-category"
                label="Category"
                required
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
              >
                {sectorFilteredCategories.length === 0 ? (
                  <option value="">No categories available</option>
                ) : (
                  sectorFilteredCategories.map((cat) => {
                    const catSector = resolveApiCategorySector(cat);
                    return (
                      <option key={cat._id} value={cat._id}>
                        {cat.name}
                        {!catSector ? " (Unassigned section)" : ""}
                        {!cat.isActive ? " (Inactive)" : ""}
                      </option>
                    );
                  })
                )}
              </Select>
              {!hasExactSectorCategories ? (
                <p className="mt-1.5 text-[12px] text-slate-600">
                  No categories are assigned to this section yet.{" "}
                  <Link
                    href="/admin/categories"
                    className="font-semibold text-green-600 hover:underline"
                  >
                    Create or assign a category →
                  </Link>
                </p>
              ) : null}
            </div>
          </div>

          {/* Step 2: Product Core & Pricing */}
          <div>
            <h2 className="mb-3 text-[16px] text-ink-900">
              2. Product Details &amp; Wholesale Pricing
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                id="prod-sku"
                label="SKU"
                required
                value={sku}
                onChange={(e) => setSku(e.target.value)}
              />
              <Input
                id="prod-slug"
                label="Slug (optional)"
                placeholder="auto-generated-if-blank"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
              />

              <div className="sm:col-span-2">
                <Input
                  id="prod-name"
                  label="Product name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>

              <Input
                id="prod-unit"
                label="Unit"
                placeholder="piece / carton / kg / set"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
              />

              <div className="sm:col-span-2 rounded-[10px] border border-line-300 bg-porcelain-100 p-3.5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end">
                  <div className="sm:col-span-4">
                    <Input
                      id="prod-base-price"
                      label="Base price (Tk)"
                      type="number"
                      step="0.01"
                      min={0}
                      required
                      placeholder="e.g. 500"
                      value={basePrice}
                      onChange={(e) => setBasePrice(e.target.value)}
                    />
                  </div>

                  <div className="hidden pb-2.5 text-center font-display text-[20px] font-extrabold text-slate-600 sm:col-span-1 sm:block">
                    +
                  </div>

                  <div className="sm:col-span-4">
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="prod-margin-value"
                          className="text-[14px] font-semibold text-ink-900"
                        >
                          Extra margin
                        </label>
                        <div
                          role="group"
                          aria-label="Margin type"
                          className="inline-flex rounded-[6px] border border-line-300 bg-surface p-0.5"
                        >
                          <button
                            type="button"
                            onClick={() => setMarginType("flat")}
                            aria-pressed={marginType === "flat"}
                            className={[
                              "min-w-[34px] cursor-pointer rounded-[4px] px-2 py-0.5 text-[11px] font-bold transition-colors",
                              marginType === "flat"
                                ? "bg-green-600 text-white"
                                : "text-slate-600 hover:text-ink-900",
                            ].join(" ")}
                          >
                            Tk
                          </button>
                          <button
                            type="button"
                            onClick={() => setMarginType("percent")}
                            aria-pressed={marginType === "percent"}
                            className={[
                              "min-w-[30px] cursor-pointer rounded-[4px] px-2 py-0.5 text-[11px] font-bold transition-colors",
                              marginType === "percent"
                                ? "bg-green-600 text-white"
                                : "text-slate-600 hover:text-ink-900",
                            ].join(" ")}
                          >
                            %
                          </button>
                        </div>
                      </div>
                      <input
                        id="prod-margin-value"
                        type="number"
                        step="0.01"
                        min={0}
                        placeholder={marginType === "percent" ? "e.g. 10" : "e.g. 50"}
                        value={marginValue}
                        onChange={(e) => setMarginValue(e.target.value)}
                        className="min-h-[44px] w-full rounded-[8px] border border-line-300 bg-surface px-3.5 text-[16px] text-ink-900 placeholder:text-slate-600/80 focus:border-green-600"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col justify-center rounded-[8px] border border-green-600/30 bg-surface px-3 py-2 sm:col-span-3 sm:min-h-[44px]">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                      Final price
                    </span>
                    <span className="font-price text-[20px] leading-tight text-green-600">
                      Tk{" "}
                      {(() => {
                        const base = Number(basePrice);
                        const mv = Number(marginValue);
                        if (!Number.isFinite(base) || base <= 0) return "0";
                        if (!Number.isFinite(mv) || mv <= 0) {
                          return String(Math.round(base));
                        }
                        return String(
                          marginType === "percent"
                            ? Math.round(base * (1 + mv / 100))
                            : Math.round(base + mv)
                        );
                      })()}
                    </span>
                  </div>
                </div>
                <p className="mt-2 text-[12px] text-slate-600">
                  Visitors see the rounded whole-Tk final price (also applied to
                  pricing tiers). Sellers only see the base price.
                </p>
              </div>

              <Input
                id="prod-cod-advance"
                label="COD advance % (optional, 0–100)"
                type="number"
                step="0.01"
                min={0}
                max={100}
                placeholder="e.g., 10"
                value={codAdvancePercent}
                onChange={(e) => setCodAdvancePercent(e.target.value)}
              />

              <Input
                id="prod-stock"
                label="Stock quantity"
                type="number"
                min={0}
                required
                value={stockQuantity}
                onChange={(e) => setStockQuantity(e.target.value)}
              />

              <Input
                id="prod-pack-size"
                label="Pack size"
                type="number"
                min={1}
                value={packSize}
                onChange={(e) => setPackSize(e.target.value)}
              />

              <Input
                id="prod-moq"
                label="Minimum order quantity (MOQ)"
                type="number"
                min={1}
                required
                value={moq}
                onChange={(e) => setMoq(e.target.value)}
              />

              <Input
                id="prod-increment"
                label="Order increment"
                type="number"
                min={1}
                value={orderIncrement}
                onChange={(e) => setOrderIncrement(e.target.value)}
              />

              <div className="sm:col-span-2">
                <Input
                  id="prod-tags"
                  label="Tags (comma-separated)"
                  value={tagsText}
                  onChange={(e) => setTagsText(e.target.value)}
                />
              </div>

              <div className="sm:col-span-2">
                <Textarea
                  id="prod-description"
                  label="Description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div className="sm:col-span-2">
                <Textarea
                  id="prod-tiers"
                  label="Pricing tiers (one per line: minQty:maxQty:unitPrice, leave maxQty blank for open-ended)"
                  placeholder="10:49:420&#10;50::390"
                  value={tiersText}
                  onChange={(e) => setTiersText(e.target.value)}
                />
              </div>

              <div className="sm:col-span-2">
                <ProductImageUploader
                  token={accessToken}
                  images={images}
                  onChange={setImages}
                />
              </div>
            </div>
          </div>

          {/* Step 3: Internal Supplier & Cost */}
          <div className="border-t border-line-300 pt-4">
            <h2 className="mb-3 text-[16px] text-ink-900">
              3. Internal Seller &amp; Cost Fields (Admin-only)
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Select
                id="prod-seller"
                label="Internal seller"
                value={sellerId}
                onChange={(e) => setSellerId(e.target.value)}
              >
                <option value="">None selected</option>
                {sellers.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.companyName} ({s.contactName})
                  </option>
                ))}
              </Select>
              <Input
                id="prod-seller-sku"
                label="Seller SKU"
                value={sellerSku}
                onChange={(e) => setSellerSku(e.target.value)}
              />
              <Input
                id="prod-cost-price"
                label="Cost price (Tk)"
                type="number"
                step="0.01"
                min={0}
                value={costPrice}
                onChange={(e) => setCostPrice(e.target.value)}
              />
              <div className="sm:col-span-3">
                <Textarea
                  id="prod-internal-notes"
                  label="Internal notes"
                  value={internalNotes}
                  onChange={(e) => setInternalNotes(e.target.value)}
                />
              </div>
            </div>
          </div>

          {/* Step 4: SEO & Search Appearance */}
          <div className="border-t border-line-300 pt-4">
            <h2 className="mb-3 text-[16px] text-ink-900">
              4. Search Engine Optimization (SEO)
            </h2>
            <SeoMetadataFields
              value={seo}
              onChange={setSeo}
              fallbackTitle={name}
              fallbackDescription={description}
              previewPath={`/product/${slug.trim() || "product-slug"}`}
              baseUrl={siteSettings?.seo?.canonicalBaseUrl || "https://aarots.com"}
              idPrefix="prod-seo"
            />
          </div>

          <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-[14px] font-semibold text-ink-900">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-5 w-5 accent-green-600"
            />
            Visible on storefront (isActive)
          </label>

          <div className="flex flex-col gap-3 border-t border-line-300 pt-4 sm:flex-row">
            <Button
              type="submit"
              variant="primary"
              isLoading={saving}
              className="sm:min-w-[180px]"
            >
              {isNew ? "Publish product" : "Save changes"}
            </Button>
            <Link
              href="/admin/products"
              className="inline-flex min-h-[44px] items-center justify-center rounded-[8px] border border-green-600 bg-surface px-5 text-[15px] font-semibold text-green-600 hover:bg-porcelain-100"
            >
              Cancel
            </Link>
          </div>
        </form>
      )}
    </div>
  );
}
