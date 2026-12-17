"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Package, ShieldAlert } from "lucide-react";
import { useAccessToken, useCurrentUser, useIsSeller } from "@/stores/authStore";
import { useToastStore } from "@/stores/toastStore";
import { ApiError, sellerPortalApi } from "@/lib/api-client";
import type { AdminProduct } from "@/lib/api-types";
import { deriveStockStatus } from "@/lib/mappers";
import { getSectorLabel } from "@/lib/sectors";
import { useMounted } from "@/lib/useMounted";
import { formatTk } from "@/lib/format";
import { StockBadge } from "@/components/ui/Badge";

export default function SellerProductsPage() {
  const router = useRouter();
  const hydrated = useMounted();
  const accessToken = useAccessToken();
  const currentUser = useCurrentUser();
  const isSeller = useIsSeller();
  const showToast = useToastStore((s) => s.showToast);

  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [canEditProducts, setCanEditProducts] = useState(
    Boolean(currentUser?.canEditProducts)
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!accessToken || !isSeller) return;
    setLoading(true);
    setError("");
    try {
      const [prodsRes, insights] = await Promise.all([
        sellerPortalApi
          .listProducts(accessToken, { page: 1, limit: 100 })
          .catch(() => null),
        sellerPortalApi.getInsights(accessToken).catch(() => null),
      ]);

      if (!prodsRes && !insights) {
        throw new Error("Could not load assigned products from backend.");
      }

      const items =
        prodsRes && prodsRes.items.length > 0
          ? prodsRes.items
          : insights?.products ?? [];
      setProducts(items);

      if (insights) {
        const accObj =
          insights.account && typeof insights.account === "object"
            ? insights.account
            : insights.seller.account &&
                typeof insights.seller.account === "object"
              ? insights.seller.account
              : null;
        setCanEditProducts(
          Boolean(
            insights.canEditProducts ??
              accObj?.canEditProducts ??
              insights.seller.canEditProducts ??
              currentUser?.canEditProducts
          )
        );
      }
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : "Failed to load products";
      setError(msg);
      showToast(msg, "error");
    } finally {
      setLoading(false);
    }
  }, [accessToken, isSeller, currentUser?.canEditProducts, showToast]);

  useEffect(() => {
    if (!hydrated) return;
    if (!accessToken || !isSeller) {
      router.replace("/seller/login");
      return;
    }
    load();
  }, [hydrated, accessToken, isSeller, router, load]);

  if (!hydrated || !accessToken || !isSeller) return null;

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-5 lg:px-6">
      <h1 className="text-[26px] text-ink-900 sm:text-[32px]">My Products</h1>
      <p className="text-[14px] text-slate-600">
        {products.length} {products.length === 1 ? "product" : "products"} linked
        to your seller profile.
      </p>

      {!canEditProducts ? (
        <div className="mt-4 flex items-center gap-2.5 rounded-[8px] border border-line-300 bg-surface p-3.5 text-[13px] text-slate-600">
          <ShieldAlert className="h-4 w-4 shrink-0 text-ink-900" aria-hidden="true" />
          <span>
            Your account is currently in{" "}
            <strong className="text-ink-900">View Only</strong> mode. Contact Admin
            to grant permission to edit product details.
          </span>
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="mt-4 rounded-[8px] border border-brick-600 bg-surface p-4 text-[14px] font-semibold text-brick-600"
        >
          {error}
        </div>
      ) : null}

      <div className="mt-5 overflow-hidden rounded-[12px] border border-line-300 bg-surface">
        {loading ? (
          <div className="h-40 animate-skeleton bg-surface" />
        ) : products.length === 0 ? (
          <div className="p-8 text-center text-[15px] text-slate-600">
            No products assigned to your seller profile yet.
          </div>
        ) : (
          <div className="divide-y divide-line-300">
            {products.map((product) => {
              const catObj =
                typeof product.category === "object" && product.category
                  ? product.category
                  : null;
              const stockStatus = deriveStockStatus(
                product.stockQuantity,
                product.moq
              );
              const imgUrl = product.images[0] || "";

              return (
                <div
                  key={product._id}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-[8px] border border-line-300 bg-porcelain-100">
                      {imgUrl ? (
                        <Image
                          src={imgUrl}
                          alt={product.name}
                          fill
                          sizes="56px"
                          className="object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-slate-600">
                          <Package className="h-5 w-5" aria-hidden="true" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-semibold text-ink-900">
                        {product.name}
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[13px] text-slate-600">
                        {getSectorLabel(product.sector) ? (
                          <span className="rounded-[6px] border border-green-600 bg-porcelain-100 px-1.5 py-0.5 text-[11px] font-semibold text-green-600">
                            {getSectorLabel(product.sector)}
                          </span>
                        ) : null}
                        <span>SKU: {product.sku}</span>
                        <span>•</span>
                        <span>{catObj?.name ?? "Category"}</span>
                        <span>•</span>
                        <span className="font-price text-[14px] text-ink-900">
                          {formatTk(product.basePrice)}
                        </span>
                        <span>• Stock: {product.stockQuantity}</span>
                        <StockBadge status={stockStatus} />
                        <span className="rounded-[6px] border border-line-300 bg-porcelain-100 px-2 py-0.5 text-[11px] font-semibold text-ink-900">
                          Orders: {product.orderCount ?? 0} · Qty ordered:{" "}
                          {product.unitsOrdered ?? 0}
                        </span>
                      </div>
                    </div>
                  </div>

                  {canEditProducts ? (
                    <Link
                      href={`/seller/products/${product._id}`}
                      className="inline-flex min-h-[42px] items-center rounded-[8px] border border-green-600 bg-surface px-4 text-[13px] font-semibold text-green-600 hover:bg-porcelain-100"
                    >
                      Edit details
                    </Link>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
