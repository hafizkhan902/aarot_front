"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ExternalLink,
  KeyRound,
  MapPin,
  Package,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Store,
} from "lucide-react";
import {
  useAccessToken,
  useAuthStore,
  useCurrentUser,
  useIsSeller,
} from "@/stores/authStore";
import { ApiError, sellerPortalApi } from "@/lib/api-client";
import type { AdminProduct, SellerInsights, SellerOrder } from "@/lib/api-types";
import { deriveStockStatus } from "@/lib/mappers";
import { getSectorLabel } from "@/lib/sectors";
import { useMounted } from "@/lib/useMounted";
import { formatShortDate, formatTk } from "@/lib/format";
import {
  buildGoogleMapsUrl,
  formatSellerLocationText,
} from "@/components/ui/OsmLocationPicker";
import {
  ExpressBadge,
  OrderStatusBadge,
  StockBadge,
} from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";

export default function SellerDashboardPage() {
  const router = useRouter();
  const hydrated = useMounted();
  const accessToken = useAccessToken();
  const currentUser = useCurrentUser();
  const isSeller = useIsSeller();
  const refreshMe = useAuthStore((s) => s.refreshMe);

  const [insights, setInsights] = useState<SellerInsights | null>(null);
  const [assignedProducts, setAssignedProducts] = useState<AdminProduct[]>([]);
  const [recentOrders, setRecentOrders] = useState<SellerOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadSellerProfile = useCallback(async () => {
    if (!accessToken || !isSeller) return;
    setLoading(true);
    setError("");
    try {
      const [meRes, prodsRes, ordersRes] = await Promise.all([
        sellerPortalApi.getInsights(accessToken).catch(() => null),
        sellerPortalApi
          .listProducts(accessToken, { page: 1, limit: 100 })
          .catch(() => null),
        sellerPortalApi
          .listOrders(accessToken, { page: 1, limit: 100 })
          .catch(() => null),
      ]);

      if (!meRes && !prodsRes) {
        throw new Error("Could not load seller profile from backend.");
      }

      if (meRes) {
        setInsights(meRes);
      }

      const insightsProductMap = new Map(
        (meRes?.products ?? []).map((p) => [p._id, p])
      );
      const productsList = (
        prodsRes && prodsRes.items.length > 0
          ? prodsRes.items
          : meRes?.products ?? []
      ).map((p) => {
        const insightProd = insightsProductMap.get(p._id);
        return {
          ...p,
          orderCount: p.orderCount ?? insightProd?.orderCount,
          unitsOrdered: p.unitsOrdered ?? insightProd?.unitsOrdered,
          orderRevenue: p.orderRevenue ?? insightProd?.orderRevenue,
        };
      });
      setAssignedProducts(productsList);

      const ordersList =
        ordersRes && ordersRes.items.length > 0
          ? ordersRes.items
          : meRes?.recentOrders ?? [];
      setRecentOrders(ordersList);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : "Failed to load seller profile."
      );
    } finally {
      setLoading(false);
    }
  }, [accessToken, isSeller]);

  useEffect(() => {
    if (!hydrated) return;
    if (!accessToken || !isSeller) {
      router.replace("/seller/login");
      return;
    }
    refreshMe();
    loadSellerProfile();
  }, [hydrated, accessToken, isSeller, router, refreshMe, loadSellerProfile]);

  if (!hydrated || !accessToken || !isSeller) return null;

  const accountObj =
    insights?.account && typeof insights.account === "object"
      ? insights.account
      : insights?.seller?.account && typeof insights.seller.account === "object"
        ? insights.seller.account
        : null;

  const canEditProducts = Boolean(
    insights?.canEditProducts ??
      accountObj?.canEditProducts ??
      insights?.seller?.canEditProducts ??
      currentUser?.canEditProducts
  );

  const productCount = insights?.productCount ?? assignedProducts.length;
  const totalOrders = insights?.totalOrders ?? recentOrders.length;

  const fallbackOrderStatsByProduct = new Map<
    string,
    { orderCount: number; unitsOrdered: number }
  >();
  for (const ord of recentOrders) {
    if (ord.status === "cancelled") continue;
    const seenInOrder = new Set<string>();
    for (const line of ord.items ?? []) {
      const prodId = String(line.product);
      const cur = fallbackOrderStatsByProduct.get(prodId) ?? {
        orderCount: 0,
        unitsOrdered: 0,
      };
      cur.unitsOrdered += line.quantity ?? 0;
      if (!seenInOrder.has(prodId)) {
        cur.orderCount += 1;
        seenInOrder.add(prodId);
      }
      fallbackOrderStatsByProduct.set(prodId, cur);
    }
  }

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-5 lg:px-6">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-[12px] border border-line-300 bg-surface p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[10px] border border-green-600 bg-porcelain-100 text-green-600">
            <Store className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-[24px] leading-tight text-ink-900 sm:text-[30px]">
              {insights?.seller.companyName ||
                currentUser?.companyName ||
                "Seller Profile"}
            </h1>
            <p className="mt-1 text-[14px] text-slate-600">
              {insights?.seller.contactName || currentUser?.fullName} ·{" "}
              {accountObj?.email || currentUser?.email}
              {insights?.seller.phone ? ` · ${insights.seller.phone}` : ""}
            </p>
            {insights?.seller.location ? (
              <p className="mt-1.5 flex flex-wrap items-center gap-2 text-[13px] text-ink-900">
                <span className="inline-flex items-center gap-1 font-semibold">
                  <MapPin className="h-4 w-4 text-green-600" aria-hidden="true" />
                  {formatSellerLocationText(insights.seller.location)}
                </span>
                <a
                  href={buildGoogleMapsUrl(
                    insights.seller.location.latitude,
                    insights.seller.location.longitude
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-green-600 hover:underline"
                >
                  <span>View on Google Maps</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={[
              "inline-flex items-center gap-1.5 rounded-[8px] border px-3 py-1.5 text-[13px] font-semibold",
              canEditProducts
                ? "border-green-600 bg-porcelain-100 text-green-600"
                : "border-line-300 bg-porcelain-100 text-slate-600",
            ].join(" ")}
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            {canEditProducts
              ? "Product Editing: Permitted"
              : "Product Editing: View Only"}
          </span>
          <Link
            href="/seller/change-password"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[8px] border border-line-300 bg-porcelain-100 px-3 text-[13px] font-semibold text-ink-900 hover:border-green-600 hover:text-green-600"
          >
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            Change password
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="mt-6 h-48 rounded-[12px] border border-line-300 bg-surface animate-skeleton" />
      ) : error ? (
        <div className="mt-6 rounded-[12px] border border-brick-600 bg-surface p-5">
          <p className="text-[14px] font-semibold text-brick-600">{error}</p>
          <Button
            variant="secondary"
            size="sm"
            onClick={loadSellerProfile}
            className="mt-3"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Retry
          </Button>
        </div>
      ) : (
        <>
          {/* Insights Strip */}
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-[12px] border border-line-300 bg-surface p-4">
              <p className="text-[12px] text-slate-600">Assigned products</p>
              <p className="font-price mt-1 text-[26px] text-ink-900">
                {productCount}
              </p>
            </div>
            <div className="rounded-[12px] border border-line-300 bg-surface p-4">
              <p className="text-[12px] text-slate-600">Total orders</p>
              <p className="font-price mt-1 text-[26px] text-ink-900">
                {totalOrders}
              </p>
            </div>
            <div className="rounded-[12px] border border-line-300 bg-surface p-4">
              <p className="text-[12px] text-slate-600">Units ordered</p>
              <p className="font-price mt-1 text-[26px] text-ink-900">
                {insights?.totalUnitsSold ?? 0}
              </p>
            </div>
            <div className="rounded-[12px] border border-line-300 bg-surface p-4">
              <p className="text-[12px] text-slate-600">Order volume</p>
              <p className="font-price mt-1 text-[24px] text-green-600">
                {formatTk(insights?.totalRevenue ?? 0)}
              </p>
            </div>
          </div>

          {/* Assigned Products Shown Directly on Seller Profile */}
          <section className="mt-6 rounded-[12px] border border-line-300 bg-surface p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-300 pb-3">
              <div className="flex items-center gap-2">
                <Package className="h-5 w-5 text-green-600" aria-hidden="true" />
                <h2 className="text-[20px] text-ink-900">
                  Assigned Products ({assignedProducts.length})
                </h2>
              </div>
              <Link
                href="/seller/products"
                className="inline-flex items-center gap-1 text-[13px] font-semibold text-green-600 hover:underline"
              >
                <span>Open full products view</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            {assignedProducts.length === 0 ? (
              <p className="py-8 text-center text-[14px] text-slate-600">
                No products are assigned to your seller profile yet.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-line-300">
                {assignedProducts.map((product) => {
                  const catObj =
                    typeof product.category === "object" && product.category
                      ? product.category
                      : null;
                  const stockStatus = deriveStockStatus(
                    product.stockQuantity,
                    product.moq
                  );
                  const imgUrl = product.images?.[0] || "";
                  const fallbackStats = fallbackOrderStatsByProduct.get(
                    product._id
                  );
                  const orderCount =
                    product.orderCount ?? fallbackStats?.orderCount ?? 0;
                  const unitsOrdered =
                    product.unitsOrdered ?? fallbackStats?.unitsOrdered ?? 0;

                  return (
                    <div
                      key={product._id}
                      className="flex flex-col gap-3 py-3.5 first:pt-0 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-[8px] border border-line-300 bg-porcelain-100">
                          {imgUrl ? (
                            <Image
                              src={imgUrl}
                              alt={product.name}
                              fill
                              sizes="48px"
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
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[12px] text-slate-600">
                            {getSectorLabel(product.sector) ? (
                              <span className="rounded-[6px] border border-green-600 bg-porcelain-100 px-1.5 py-0.5 text-[11px] font-semibold text-green-600">
                                {getSectorLabel(product.sector)}
                              </span>
                            ) : null}
                            <span>SKU: {product.sku}</span>
                            {catObj ? (
                              <>
                                <span>•</span>
                                <span>{catObj.name}</span>
                              </>
                            ) : null}
                            <span>•</span>
                            <span className="font-price text-[13px] text-ink-900">
                              {formatTk(product.basePrice)}
                            </span>
                            <span>• Stock: {product.stockQuantity}</span>
                            <StockBadge status={stockStatus} />
                            <span className="rounded-[6px] border border-line-300 bg-porcelain-100 px-2 py-0.5 text-[11px] font-semibold text-ink-900">
                              Orders: {orderCount} · Qty ordered: {unitsOrdered}
                            </span>
                          </div>
                        </div>
                      </div>

                      {canEditProducts ? (
                        <Link
                          href={`/seller/products/${product._id}`}
                          className="inline-flex min-h-[40px] items-center rounded-[8px] border border-green-600 bg-surface px-3.5 text-[13px] font-semibold text-green-600 hover:bg-porcelain-100"
                        >
                          Edit details
                        </Link>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Recent Seller Orders */}
          <section className="mt-6 rounded-[12px] border border-line-300 bg-surface p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-300 pb-3">
              <div className="flex items-center gap-2">
                <ShoppingBag className="h-5 w-5 text-green-600" aria-hidden="true" />
                <h2 className="text-[20px] text-ink-900">
                  Recent Orders ({recentOrders.length})
                </h2>
              </div>
              <Link
                href="/seller/orders"
                className="inline-flex items-center gap-1 text-[13px] font-semibold text-green-600 hover:underline"
              >
                <span>View all {totalOrders} orders</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            {recentOrders.length === 0 ? (
              <p className="py-8 text-center text-[14px] text-slate-600">
                No orders recorded for your assigned products yet.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-line-300 text-[14px]">
                {recentOrders.map((order) => {
                  const buyerLabel =
                    order.buyer && typeof order.buyer === "object"
                      ? order.buyer.companyName
                      : "Wholesale Buyer";
                  return (
                    <li
                      key={order._id}
                      className="flex flex-wrap items-start justify-between gap-2 py-3 first:pt-0"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-price text-[16px] text-ink-900">
                            {order.orderNumber}
                          </p>
                          {order.isExpress ? <ExpressBadge /> : null}
                        </div>
                        <p className="text-[12px] text-slate-600">
                          {formatShortDate(order.createdAt)} · {buyerLabel}
                          {typeof order.sellerUnits === "number"
                            ? ` · ${order.sellerUnits} units`
                            : ""}
                        </p>
                        {order.items && order.items.length > 0 ? (
                          <p className="mt-1 text-[12px] text-ink-900">
                            {order.items
                              .map(
                                (item) =>
                                  `${item.name} × ${item.quantity} ${item.unit}`
                              )
                              .join(" · ")}
                          </p>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="font-price text-[15px] text-ink-900">
                          {formatTk(order.sellerSubtotal ?? order.totalAmount)}
                        </span>
                        <OrderStatusBadge status={order.status} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
