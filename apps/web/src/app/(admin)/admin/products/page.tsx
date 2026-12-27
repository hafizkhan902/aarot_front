"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Package, Plus, Search, Trash2 } from "lucide-react";
import { useAccessToken, useIsAdmin } from "@/stores/authStore";
import { useAppDataStore } from "@/stores/appDataStore";
import { useToastStore } from "@/stores/toastStore";
import { ApiError, adminProductsApi } from "@/lib/api-client";
import type { AdminProduct } from "@/lib/api-types";
import { deriveStockStatus, resolveApiCategorySector } from "@/lib/mappers";
import { getSectorLabel, SECTORS, type SectorSlug } from "@/lib/sectors";
import { useMounted } from "@/lib/useMounted";
import { formatTk } from "@/lib/format";
import { StockBadge } from "@/components/ui/Badge";

export default function AdminProductsPage() {
  const router = useRouter();
  const hydrated = useMounted();
  const accessToken = useAccessToken();
  const isAdmin = useIsAdmin();
  const fetchCatalog = useAppDataStore((s) => s.fetchCatalog);
  const showToast = useToastStore((s) => s.showToast);

  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [sectorFilter, setSectorFilter] = useState<"all" | SectorSlug>("all");

  const loadProducts = useCallback(async () => {
    if (!accessToken || !isAdmin) return;
    setLoading(true);
    try {
      const res = await adminProductsApi.list(accessToken, {
        page: 1,
        limit: 100,
      });
      setProducts(res.items);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Failed to load products",
        "error"
      );
    } finally {
      setLoading(false);
    }
  }, [accessToken, isAdmin, showToast]);

  useEffect(() => {
    if (!hydrated) return;
    if (!accessToken || !isAdmin) {
      router.replace("/account/login");
      return;
    }
    loadProducts();
  }, [hydrated, accessToken, isAdmin, router, loadProducts]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      if (sectorFilter !== "all") {
        const prodSector =
          p.sector ??
          (typeof p.category === "object" && p.category
            ? resolveApiCategorySector({
                slug: p.category.slug,
                sector: undefined,
                parentCategory: undefined,
              })
            : undefined);
        if (prodSector !== sectorFilter) return false;
      }
      if (!q) return true;
      const catName =
        typeof p.category === "object" && p.category ? p.category.name : "";
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        catName.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q)
      );
    });
  }, [products, query, sectorFilter]);

  if (!hydrated || !accessToken || !isAdmin) return null;

  const handleToggleActive = async (product: AdminProduct) => {
    try {
      const updated = await adminProductsApi.patch(accessToken, product._id, {
        isActive: !product.isActive,
      });
      setProducts((prev) =>
        prev.map((p) => (p._id === updated._id ? updated : p))
      );
      fetchCatalog(true);
      showToast(
        updated.isActive
          ? `Published "${updated.name}"`
          : `Hidden "${updated.name}"`
      );
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Failed to update visibility",
        "error"
      );
    }
  };

  const handleDelete = async (product: AdminProduct) => {
    if (!window.confirm(`Delete "${product.name}"? This also removes it from carts.`)) {
      return;
    }
    try {
      await adminProductsApi.remove(accessToken, product._id);
      setProducts((prev) => prev.filter((p) => p._id !== product._id));
      fetchCatalog(true);
      showToast(`Deleted "${product.name}"`);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Failed to delete product",
        "error"
      );
    }
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-5 lg:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[26px] text-ink-900 sm:text-[32px]">Products</h1>
          <p className="text-[14px] text-slate-600">
            {products.length} total ({products.filter((p) => p.isActive).length}{" "}
            active on storefront)
          </p>
        </div>

        <Link
          href="/admin/products/new"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-[8px] bg-marigold-400 px-5 text-[15px] font-semibold text-ink-900 hover:brightness-95"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add Product
        </Link>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-[360px]">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-600"
            aria-hidden="true"
          />
          <label htmlFor="admin-product-search" className="sr-only">
            Filter products
          </label>
          <input
            id="admin-product-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by name, SKU, or category..."
            className="min-h-[44px] w-full rounded-[8px] border border-line-300 bg-surface pl-10 pr-4 text-[15px] text-ink-900"
          />
        </div>

        <select
          aria-label="Filter by section"
          value={sectorFilter}
          onChange={(e) => setSectorFilter(e.target.value as "all" | SectorSlug)}
          className="min-h-[44px] rounded-[8px] border border-line-300 bg-surface px-3 text-[14px] font-semibold text-ink-900"
        >
          <option value="all">All Sections</option>
          {SECTORS.map((sec) => (
            <option key={sec.slug} value={sec.slug}>
              {sec.label}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-5 overflow-hidden rounded-[12px] border border-line-300 bg-surface">
        {loading ? (
          <div className="h-40 animate-skeleton bg-surface" />
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-[15px] text-slate-600">
            No products found.
          </div>
        ) : (
          <div className="divide-y divide-line-300">
            {filtered.map((product) => {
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
                  <div className="flex items-center gap-3 min-w-0 flex-1">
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
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-[15px] font-semibold text-ink-900">
                          {product.name}
                        </p>
                        {!product.isActive ? (
                          <span className="rounded-[6px] border border-line-300 bg-porcelain-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                            Hidden
                          </span>
                        ) : null}
                      </div>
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
                      </div>
                      {product.seller && typeof product.seller === "object" ? (
                        <p className="mt-0.5 text-[12px] text-slate-600">
                          Seller: {product.seller.companyName}
                          {typeof product.costPrice === "number"
                            ? ` · Cost: ${formatTk(product.costPrice)}`
                            : ""}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleActive(product)}
                      aria-label={product.isActive ? "Hide product" : "Show product"}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[8px] border border-line-300 bg-surface px-3 text-[13px] font-semibold text-ink-900 hover:border-green-600 cursor-pointer"
                    >
                      {product.isActive ? (
                        <>
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                          Hide
                        </>
                      ) : (
                        <>
                          <Eye className="h-4 w-4 text-green-600" aria-hidden="true" />
                          Show
                        </>
                      )}
                    </button>

                    <Link
                      href={`/admin/products/${product._id}`}
                      className="inline-flex min-h-[44px] items-center rounded-[8px] border border-green-600 bg-surface px-3.5 text-[13px] font-semibold text-green-600 hover:bg-porcelain-100"
                    >
                      Edit
                    </Link>

                    <button
                      type="button"
                      onClick={() => handleDelete(product)}
                      aria-label={`Delete ${product.name}`}
                      className="flex h-[44px] w-[44px] items-center justify-center rounded-[8px] border border-line-300 text-slate-600 hover:border-brick-600 hover:text-brick-600 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
