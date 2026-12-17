"use client";

import React, { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAccessToken, useCurrentUser, useIsSeller } from "@/stores/authStore";
import { useAppDataStore } from "@/stores/appDataStore";
import { useToastStore } from "@/stores/toastStore";
import { ApiError, sellerPortalApi } from "@/lib/api-client";
import type { PricingTierDto, UpdateProductDto } from "@/lib/api-types";
import { useMounted } from "@/lib/useMounted";
import { Button } from "@/components/ui/Button";
import { Input, Textarea } from "@/components/ui/Input";
import { ProductImageUploader } from "@/components/ui/ProductImageUploader";

export default function SellerProductEditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const hydrated = useMounted();
  const accessToken = useAccessToken();
  const currentUser = useCurrentUser();
  const isSeller = useIsSeller();
  const fetchCatalog = useAppDataStore((s) => s.fetchCatalog);
  const showToast = useToastStore((s) => s.showToast);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [canEdit, setCanEdit] = useState(Boolean(currentUser?.canEditProducts));

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [unit, setUnit] = useState("piece");
  const [packSize, setPackSize] = useState("1");
  const [moq, setMoq] = useState("1");
  const [orderIncrement, setOrderIncrement] = useState("1");
  const [basePrice, setBasePrice] = useState("");
  const [stockQuantity, setStockQuantity] = useState("0");
  const [tiersText, setTiersText] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [tagsText, setTagsText] = useState("");
  const [sellerSku, setSellerSku] = useState("");

  useEffect(() => {
    if (!hydrated) return;
    if (!accessToken || !isSeller) {
      router.replace("/seller/login");
      return;
    }

    let cancelled = false;
    async function load() {
      if (!accessToken) return;
      setLoading(true);
      try {
        const [prod, insights] = await Promise.all([
          sellerPortalApi.getProduct(accessToken, id),
          sellerPortalApi.getInsights(accessToken).catch(() => null),
        ]);
        if (cancelled) return;

        if (insights) {
          const accObj =
            insights.account && typeof insights.account === "object"
              ? insights.account
              : insights.seller.account &&
                  typeof insights.seller.account === "object"
                ? insights.seller.account
                : null;
          setCanEdit(
            Boolean(
              insights.canEditProducts ??
                accObj?.canEditProducts ??
                insights.seller.canEditProducts ??
                currentUser?.canEditProducts
            )
          );
        }

        setName(prod.name);
        setDescription(prod.description ?? "");
        setUnit(prod.unit);
        setPackSize(String(prod.packSize));
        setMoq(String(prod.moq));
        setOrderIncrement(String(prod.orderIncrement));
        setBasePrice(String(prod.basePrice));
        setStockQuantity(String(prod.stockQuantity));
        setTiersText(
          (prod.pricingTiers ?? [])
            .map((t) => `${t.minQuantity}:${t.maxQuantity ?? ""}:${t.unitPrice}`)
            .join("\n")
        );
        setImages(prod.images ?? []);
        setTagsText((prod.tags ?? []).join(", "));
        setSellerSku(prod.sellerSku ?? "");
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof ApiError ? err.message : "Failed to load product."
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
  }, [hydrated, accessToken, isSeller, id, router, currentUser?.canEditProducts]);

  if (!hydrated || !accessToken || !isSeller) return null;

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
    if (!canEdit) return;
    setError("");

    const numBasePrice = Number(basePrice);
    if (!name.trim() || Number.isNaN(numBasePrice)) {
      setError("Product name and valid base price are required.");
      return;
    }

    const dto: UpdateProductDto = {
      name: name.trim(),
      ...(description.trim() ? { description: description.trim() } : {}),
      ...(unit.trim() ? { unit: unit.trim() } : {}),
      packSize: Math.max(1, Number(packSize) || 1),
      moq: Math.max(1, Number(moq) || 1),
      orderIncrement: Math.max(1, Number(orderIncrement) || 1),
      basePrice: Math.max(0, numBasePrice),
      pricingTiers: parsePricingTiers(),
      stockQuantity: Math.max(0, Number(stockQuantity) || 0),
      images,
      tags: tagsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      ...(sellerSku.trim() ? { sellerSku: sellerSku.trim() } : {}),
    };

    setSaving(true);
    try {
      await sellerPortalApi.updateProduct(accessToken, id, dto);
      fetchCatalog(true);
      showToast("Product details updated");
      router.push("/seller/products");
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to update product."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-[820px] px-4 py-6 sm:px-5 lg:py-8">
      <div className="mb-5 flex items-center justify-between gap-3">
        <h1 className="text-[26px] text-ink-900 sm:text-[32px]">
          Edit Product Details
        </h1>
        <Link
          href="/seller/products"
          className="text-[14px] font-semibold text-green-600 hover:underline"
        >
          ← Back to my products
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

      {!loading && !canEdit ? (
        <div className="rounded-[12px] border border-brick-600 bg-surface p-6">
          <p className="text-[15px] font-semibold text-brick-600">
            Permission required
          </p>
          <p className="mt-1 text-[14px] text-slate-600">
            The Admin has not granted permission for this seller account to edit
            product details.
          </p>
        </div>
      ) : loading ? (
        <div className="h-64 rounded-[12px] border border-line-300 bg-surface animate-skeleton" />
      ) : (
        <form
          onSubmit={handleSave}
          className="flex flex-col gap-4 rounded-[12px] border border-line-300 bg-surface p-5 sm:p-6"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Input
                id="seller-prod-name"
                label="Product name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <Input
              id="seller-prod-sku"
              label="Seller SKU"
              value={sellerSku}
              onChange={(e) => setSellerSku(e.target.value)}
            />
            <Input
              id="seller-prod-unit"
              label="Unit"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
            />
            <Input
              id="seller-prod-price"
              label="Base price (Tk)"
              type="number"
              step="0.01"
              min={0}
              required
              value={basePrice}
              onChange={(e) => setBasePrice(e.target.value)}
            />
            <Input
              id="seller-prod-stock"
              label="Stock quantity"
              type="number"
              min={0}
              required
              value={stockQuantity}
              onChange={(e) => setStockQuantity(e.target.value)}
            />
            <Input
              id="seller-prod-pack"
              label="Pack size"
              type="number"
              min={1}
              value={packSize}
              onChange={(e) => setPackSize(e.target.value)}
            />
            <Input
              id="seller-prod-moq"
              label="MOQ"
              type="number"
              min={1}
              required
              value={moq}
              onChange={(e) => setMoq(e.target.value)}
            />
            <Input
              id="seller-prod-inc"
              label="Order increment"
              type="number"
              min={1}
              value={orderIncrement}
              onChange={(e) => setOrderIncrement(e.target.value)}
            />
            <Input
              id="seller-prod-tags"
              label="Tags (comma-separated)"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
            />
            <div className="sm:col-span-2">
              <Textarea
                id="seller-prod-desc"
                label="Description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <div className="sm:col-span-2">
              <Textarea
                id="seller-prod-tiers"
                label="Pricing tiers (minQty:maxQty:unitPrice)"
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

          <div className="flex flex-col gap-3 border-t border-line-300 pt-4 sm:flex-row">
            <Button type="submit" variant="primary" isLoading={saving}>
              Save changes
            </Button>
            <Link
              href="/seller/products"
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
