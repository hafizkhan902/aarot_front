"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw, Search } from "lucide-react";
import { useAccessToken, useIsSeller } from "@/stores/authStore";
import { useToastStore } from "@/stores/toastStore";
import { ApiError, sellerPortalApi } from "@/lib/api-client";
import type { ApiOrderStatus, SellerOrder } from "@/lib/api-types";
import { useMounted } from "@/lib/useMounted";
import {
  formatPaymentMethod,
  formatShortDate,
  formatTk,
} from "@/lib/format";
import { ExpressBadge, OrderStatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";

const STATUS_TABS: Array<{ key: "all" | ApiOrderStatus; label: string }> = [
  { key: "all", label: "All" },
  { key: "pending", label: "Pending" },
  { key: "confirmed", label: "Confirmed" },
  { key: "processing", label: "Processing" },
  { key: "shipped", label: "Shipped" },
  { key: "delivered", label: "Delivered" },
  { key: "cancelled", label: "Cancelled" },
];

export default function SellerOrdersPage() {
  const router = useRouter();
  const hydrated = useMounted();
  const accessToken = useAccessToken();
  const isSeller = useIsSeller();
  const showToast = useToastStore((s) => s.showToast);

  const [orders, setOrders] = useState<SellerOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<"all" | ApiOrderStatus>("all");
  const [search, setSearch] = useState("");

  const loadOrders = useCallback(async () => {
    if (!accessToken || !isSeller) return;
    setLoading(true);
    try {
      const firstPage = await sellerPortalApi.listOrders(accessToken, {
        page: 1,
        limit: 100,
      });
      const collected = [...firstPage.items];
      const totalPages = firstPage.meta?.totalPages ?? 1;

      if (totalPages > 1) {
        const restPages = await Promise.all(
          Array.from({ length: totalPages - 1 }, (_, i) =>
            sellerPortalApi.listOrders(accessToken, {
              page: i + 2,
              limit: 100,
            })
          )
        );
        for (const pageRes of restPages) {
          collected.push(...pageRes.items);
        }
      }

      setOrders(collected);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Failed to load orders",
        "error"
      );
    } finally {
      setLoading(false);
    }
  }, [accessToken, isSeller, showToast]);

  useEffect(() => {
    if (!hydrated) return;
    if (!accessToken || !isSeller) {
      router.replace("/seller/login");
      return;
    }
    loadOrders();
  }, [hydrated, accessToken, isSeller, router, loadOrders]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((order) => {
      if (statusFilter !== "all" && order.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      const buyerText =
        order.buyer && typeof order.buyer === "object"
          ? `${order.buyer.companyName ?? ""} ${order.buyer.fullName ?? ""} ${order.buyer.email ?? ""}`
          : "";
      const itemsText = (order.items ?? [])
        .map((item) => `${item.name} ${item.sku}`)
        .join(" ");
      const haystack = `${order.orderNumber} ${order.poNumber ?? ""} ${buyerText} ${itemsText}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [orders, statusFilter, search]);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { all: orders.length };
    for (const ord of orders) {
      counts[ord.status] = (counts[ord.status] ?? 0) + 1;
    }
    return counts;
  }, [orders]);

  const totalUnits = useMemo(
    () =>
      filteredOrders.reduce(
        (sum, ord) =>
          sum +
          (ord.sellerUnits ??
            ord.items.reduce((acc, item) => acc + item.quantity, 0)),
        0
      ),
    [filteredOrders]
  );

  const totalValue = useMemo(
    () =>
      filteredOrders.reduce(
        (sum, ord) => sum + (ord.sellerSubtotal ?? ord.totalAmount ?? 0),
        0
      ),
    [filteredOrders]
  );

  if (!hydrated || !accessToken || !isSeller) return null;

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-5 lg:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[26px] text-ink-900 sm:text-[32px]">
            Seller Orders ({orders.length})
          </h1>
          <p className="text-[14px] text-slate-600">
            All wholesale orders containing products assigned to your seller profile.
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={loadOrders}
          disabled={loading}
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Refresh
        </Button>
      </div>

      {/* Filters & Summary */}
      <div className="mt-5 flex flex-col gap-3 rounded-[12px] border border-line-300 bg-surface p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {STATUS_TABS.map((tab) => {
              const active = statusFilter === tab.key;
              const count = statusCounts[tab.key] ?? 0;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusFilter(tab.key)}
                  className={[
                    "min-h-[38px] cursor-pointer rounded-[8px] border px-3 text-[13px] font-semibold transition-colors",
                    active
                      ? "border-green-600 bg-green-600 text-white"
                      : "border-line-300 bg-porcelain-100 text-ink-900 hover:border-green-600",
                  ].join(" ")}
                >
                  {tab.label} ({count})
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-72">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-600"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search order #, buyer, product, SKU..."
              aria-label="Search seller orders"
              className="min-h-[40px] w-full rounded-[8px] border border-line-300 bg-surface pl-9 pr-3 text-[13px] text-ink-900 placeholder:text-slate-600 focus:border-green-600 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 border-t border-line-300 pt-2.5 text-[13px] text-slate-600">
          <span>
            Showing <strong className="text-ink-900">{filteredOrders.length}</strong>{" "}
            {filteredOrders.length === 1 ? "order" : "orders"}
          </span>
          <span>•</span>
          <span>
            Total quantity:{" "}
            <strong className="text-ink-900">{totalUnits} units</strong>
          </span>
          <span>•</span>
          <span>
            Total value:{" "}
            <strong className="font-price text-ink-900">
              {formatTk(totalValue)}
            </strong>
          </span>
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-3">
        {loading ? (
          <div className="h-40 rounded-[12px] border border-line-300 bg-surface animate-skeleton" />
        ) : filteredOrders.length === 0 ? (
          <div className="rounded-[12px] border border-line-300 bg-surface p-8 text-center text-[15px] text-slate-600">
            {orders.length === 0
              ? "No orders found for your products yet."
              : "No orders match the current status or search filter."}
          </div>
        ) : (
          filteredOrders.map((order) => {
            const buyerObj =
              order.buyer && typeof order.buyer === "object"
                ? order.buyer
                : null;
            const buyerCompany = buyerObj?.companyName || "Wholesale Buyer";
            const buyerContact = buyerObj?.fullName
              ? `${buyerObj.fullName}${buyerObj.phone ? ` (${buyerObj.phone})` : ""}`
              : "";
            const orderUnits =
              order.sellerUnits ??
              order.items.reduce((sum, item) => sum + item.quantity, 0);

            return (
              <article
                key={order._id}
                className="rounded-[12px] border border-line-300 bg-surface p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-300 pb-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-price text-[18px] text-ink-900">
                        {order.orderNumber}
                      </span>
                      <OrderStatusBadge status={order.status} />
                      {order.isExpress ? <ExpressBadge /> : null}
                      {order.poNumber ? (
                        <span className="rounded-[6px] border border-line-300 bg-porcelain-100 px-2 py-0.5 text-[11px] font-semibold text-ink-900">
                          PO: {order.poNumber}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-0.5 text-[13px] text-slate-600">
                      {formatShortDate(order.createdAt)} · {buyerCompany}
                      {buyerContact ? ` · ${buyerContact}` : ""} ·{" "}
                      {orderUnits} {orderUnits === 1 ? "unit" : "units"} ·{" "}
                      {formatPaymentMethod(order.paymentMethod)}
                      {order.advanceAmount && order.advanceAmount > 0
                        ? ` · Adv: ${formatTk(order.advanceAmount)}`
                        : ""}
                      {order.paymentTransactionId
                        ? ` (TrxID: ${order.paymentTransactionId})`
                        : ""}
                    </p>
                  </div>
                  <span className="font-price text-[18px] text-ink-900">
                    {formatTk(order.sellerSubtotal ?? order.totalAmount)}
                  </span>
                </div>

                <ul className="mt-3 space-y-1 text-[14px]">
                  {order.items.map((item, idx) => (
                    <li key={`${item.product}-${idx}`} className="text-ink-900">
                      {item.name} ({item.sku}) ×{" "}
                      <strong>
                        {item.quantity} {item.unit}
                      </strong>{" "}
                      — {formatTk(item.lineTotal)}
                    </li>
                  ))}
                </ul>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
