"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, Download, Trash2 } from "lucide-react";
import { useAccessToken, useIsAdmin } from "@/stores/authStore";
import { useToastStore } from "@/stores/toastStore";
import { ApiError, adminOrdersApi } from "@/lib/api-client";
import type { AdminOrder, ApiOrderStatus } from "@/lib/api-types";
import { useMounted } from "@/lib/useMounted";
import { formatPaymentMethod, formatShortDate, formatTk } from "@/lib/format";
import { ExpressBadge, OrderStatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";

const STATUS_FILTERS: { id: "all" | ApiOrderStatus; label: string }[] = [
  { id: "all", label: "All" },
  { id: "pending", label: "Pending" },
  { id: "confirmed", label: "Confirmed" },
  { id: "processing", label: "Processing" },
  { id: "shipped", label: "Shipped" },
  { id: "delivered", label: "Delivered" },
  { id: "cancelled", label: "Cancelled" },
];

export default function AdminOrdersPage() {
  const router = useRouter();
  const hydrated = useMounted();
  const accessToken = useAccessToken();
  const isAdmin = useIsAdmin();
  const showToast = useToastStore((s) => s.showToast);

  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<"all" | ApiOrderStatus>("all");
  const [search, setSearch] = useState("");

  const fetchOrders = useCallback(async () => {
    if (!accessToken || !isAdmin) return;
    setLoading(true);
    try {
      const res = await adminOrdersApi.list(accessToken, {
        page: 1,
        limit: 50,
        ...(statusFilter !== "all" ? { status: statusFilter } : {}),
        ...(search.trim() ? { search: search.trim() } : {}),
      });
      setOrders(res.items);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Failed to load orders",
        "error"
      );
    } finally {
      setLoading(false);
    }
  }, [accessToken, isAdmin, statusFilter, search, showToast]);

  useEffect(() => {
    if (!hydrated) return;
    if (!accessToken || !isAdmin) {
      router.replace("/account/login");
      return;
    }
    fetchOrders();
  }, [hydrated, accessToken, isAdmin, router, fetchOrders]);

  if (!hydrated || !accessToken || !isAdmin) return null;

  const handleStatusChange = async (orderId: string, next: ApiOrderStatus) => {
    try {
      const updated = await adminOrdersApi.updateStatus(accessToken, orderId, {
        status: next,
      });
      setOrders((prev) =>
        prev.map((o) => (o._id === updated._id ? updated : o))
      );
      showToast(`${updated.orderNumber} marked as ${next}`);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Status update failed",
        "error"
      );
    }
  };

  const handleDeleteOrder = async (order: AdminOrder) => {
    if (
      !window.confirm(
        `Delete order ${order.orderNumber}? Stock will be restored if not delivered/cancelled.`
      )
    ) {
      return;
    }
    try {
      await adminOrdersApi.remove(accessToken, order._id);
      setOrders((prev) => prev.filter((o) => o._id !== order._id));
      showToast(`Deleted ${order.orderNumber}`);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Delete failed",
        "error"
      );
    }
  };

  const handleExportCsv = () => {
    const header = [
      "Order Number",
      "Date",
      "Status",
      "Express",
      "Company",
      "Buyer",
      "Email",
      "Phone",
      "Address",
      "Payment Method",
      "Payment Sender",
      "Payment TrxID",
      "PO Number",
      "Items",
      "Total Tk",
    ];
    const rows = orders.map((o) => [
      o.orderNumber,
      formatShortDate(o.createdAt),
      o.status,
      o.isExpress ? "Express" : "Standard",
      o.buyer.companyName,
      o.buyer.fullName,
      o.buyer.email,
      o.buyer.phone || "",
      `${o.shippingAddress.street}, ${o.shippingAddress.city}, ${o.shippingAddress.country}`,
      formatPaymentMethod(o.paymentMethod),
      o.paymentSenderNumber || "",
      o.paymentTransactionId || "",
      o.poNumber || "",
      o.items.map((i) => `${i.name} (${i.sku}) x${i.quantity}`).join("; "),
      String(o.totalAmount),
    ]);

    const csv = [header, ...rows]
      .map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")
      )
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `aarot-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${orders.length} orders to CSV`);
  };

  const handleCopyDispatchList = async () => {
    const dispatchOrders = orders.filter(
      (o) =>
        o.status === "pending" ||
        o.status === "confirmed" ||
        o.status === "processing"
    );
    const summary = dispatchOrders
      .map(
        (o, idx) =>
          `${idx + 1}) ${o.orderNumber} [${o.status.toUpperCase()}]${
            o.isExpress ? " [EXPRESS]" : ""
          }\n` +
          `   ${o.buyer.companyName} — ${o.buyer.fullName} (${o.buyer.phone || o.buyer.email})\n` +
          `   ${o.shippingAddress.street}, ${o.shippingAddress.city}\n` +
          `   Items: ${o.items.map((i) => `${i.name} x${i.quantity}`).join(", ")}\n` +
          `   Payment: ${formatPaymentMethod(o.paymentMethod)}${
            o.paymentSenderNumber ? ` · From ${o.paymentSenderNumber}` : ""
          }${o.paymentTransactionId ? ` · TrxID ${o.paymentTransactionId}` : ""}\n` +
          `   Total: ${formatTk(o.totalAmount)}`
      )
      .join("\n\n");

    try {
      await navigator.clipboard.writeText(
        summary || "No active orders to dispatch."
      );
      showToast("Copied dispatch summary");
    } catch {
      showToast("Copy failed", "error");
    }
  };

  const pendingCount = orders.filter((o) => o.status === "pending").length;
  const confirmedCount = orders.filter(
    (o) => o.status === "confirmed" || o.status === "processing"
  ).length;
  const activeRevenue = orders
    .filter((o) => o.status !== "cancelled")
    .reduce((sum, o) => sum + o.totalAmount, 0);

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-5 lg:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[26px] text-ink-900 sm:text-[32px]">Orders</h1>
          <p className="text-[14px] text-slate-600">
            Manage live wholesale orders from `/api/v1/admin/orders`.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={handleCopyDispatchList}>
            <Copy className="h-4 w-4" aria-hidden="true" />
            Copy Dispatch List
          </Button>
          <Button variant="secondary" size="sm" onClick={handleExportCsv}>
            <Download className="h-4 w-4" aria-hidden="true" />
            CSV Export
          </Button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-[12px] border border-line-300 bg-surface p-4">
          <p className="text-[12px] text-slate-600">Pending orders</p>
          <p className="font-price mt-1 text-[24px] text-ink-900">{pendingCount}</p>
        </div>
        <div className="rounded-[12px] border border-line-300 bg-surface p-4">
          <p className="text-[12px] text-slate-600">Confirmed / Processing</p>
          <p className="font-price mt-1 text-[24px] text-green-600">
            {confirmedCount}
          </p>
        </div>
        <div className="rounded-[12px] border border-line-300 bg-surface p-4">
          <p className="text-[12px] text-slate-600">Active order value</p>
          <p className="font-price mt-1 text-[22px] text-ink-900">
            {formatTk(activeRevenue)}
          </p>
        </div>
        <div className="rounded-[12px] border border-line-300 bg-surface p-4">
          <p className="text-[12px] text-slate-600">Loaded orders</p>
          <p className="font-price mt-1 text-[24px] text-ink-900">
            {orders.length}
          </p>
        </div>
      </div>

      {/* Search & Status Filters */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {STATUS_FILTERS.map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={[
                  "min-h-[40px] rounded-[8px] border px-3.5 text-[14px] font-semibold transition-colors duration-150 cursor-pointer",
                  active
                    ? "border-green-600 bg-green-600 text-white"
                    : "border-line-300 bg-surface text-ink-900 hover:border-green-600",
                ].join(" ")}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search order # or PO..."
          className="min-h-[40px] w-full max-w-[260px] rounded-[8px] border border-line-300 bg-surface px-3 text-[14px] text-ink-900"
        />
      </div>

      {/* Order Cards */}
      <div className="mt-5 flex flex-col gap-3">
        {loading ? (
          <div className="h-40 rounded-[12px] border border-line-300 bg-surface animate-skeleton" />
        ) : orders.length === 0 ? (
          <div className="rounded-[12px] border border-line-300 bg-surface p-8 text-center text-[15px] text-slate-600">
            No orders match this filter.
          </div>
        ) : (
          orders.map((order) => (
            <article
              key={order._id}
              className="rounded-[12px] border border-line-300 bg-surface p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line-300 pb-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-price text-[18px] text-ink-900">
                      {order.orderNumber}
                    </span>
                    <OrderStatusBadge status={order.status} />
                    {order.isExpress ? <ExpressBadge /> : null}
                    {order.poNumber ? (
                      <span className="rounded-[6px] border border-line-300 bg-porcelain-100 px-2 py-0.5 text-[12px] font-semibold text-ink-900">
                        PO: {order.poNumber}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-0.5 text-[13px] text-slate-600">
                    {formatShortDate(order.createdAt)} •{" "}
                    <strong className="text-ink-900">{order.buyer.companyName}</strong>{" "}
                    ({order.buyer.fullName}) • {order.buyer.phone || order.buyer.email}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    aria-label={`Order status for ${order.orderNumber}`}
                    value={order.status}
                    onChange={(e) =>
                      handleStatusChange(order._id, e.target.value as ApiOrderStatus)
                    }
                    className="min-h-[44px] rounded-[8px] border border-green-600 bg-surface px-3 text-[14px] font-semibold text-green-600"
                  >
                    <option value="pending">Status: Pending</option>
                    <option value="confirmed">Status: Confirmed</option>
                    <option value="processing">Status: Processing</option>
                    <option value="shipped">Status: Shipped</option>
                    <option value="delivered">Status: Delivered</option>
                    <option value="cancelled">Status: Cancelled</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => handleDeleteOrder(order)}
                    aria-label={`Delete ${order.orderNumber}`}
                    className="flex h-[44px] w-[44px] items-center justify-center rounded-[8px] border border-line-300 text-slate-600 hover:border-brick-600 hover:text-brick-600 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-4 text-[14px] md:grid-cols-3">
                <div>
                  <p className="text-[12px] font-semibold uppercase tracking-wide text-slate-600">
                    Shipping Address
                  </p>
                  <p className="mt-1 text-ink-900">
                    {order.shippingAddress.street}, {order.shippingAddress.city}
                  </p>
                  <p className="text-[13px] text-slate-600">
                    {order.shippingAddress.postalCode}, {order.shippingAddress.country}
                  </p>
                  {order.notes ? (
                    <p className="mt-1 text-[13px] text-green-600">
                      Note: {order.notes}
                    </p>
                  ) : null}
                </div>

                <div>
                  <p className="text-[12px] font-semibold uppercase tracking-wide text-slate-600">
                    Items ({order.items.length})
                  </p>
                  <ul className="mt-1 space-y-1">
                    {order.items.map((item, idx) => (
                      <li key={`${item.product}-${idx}`} className="text-ink-900">
                        {item.name} ({item.sku}) × <strong>{item.quantity}</strong>
                        {item.seller && typeof item.seller === "object"
                          ? ` · Seller: ${item.seller.companyName}`
                          : ""}
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <p className="text-[12px] font-semibold uppercase tracking-wide text-slate-600">
                    Financials
                  </p>
                  <p className="font-price mt-1 text-[20px] text-ink-900">
                    {formatTk(order.totalAmount)}
                  </p>
                  <p className="text-[13px] text-slate-600">
                    Subtotal {formatTk(order.subtotal)} + Shipping{" "}
                    {formatTk(order.shippingFee)}
                    {order.expressFee && order.expressFee > 0
                      ? ` + Express ${formatTk(order.expressFee)}`
                      : ""}
                    {order.totalSavings > 0
                      ? ` (Saved ${formatTk(order.totalSavings)})`
                      : ""}
                  </p>
                  <div className="mt-2 rounded-[8px] border border-line-300 bg-porcelain-100 px-3 py-2 text-[13px] text-ink-900">
                    <p>
                      Payment:{" "}
                      <strong>{formatPaymentMethod(order.paymentMethod)}</strong>
                    </p>
                    {order.advanceAmount && order.advanceAmount > 0 ? (
                      <p className="text-[12px] text-green-600">
                        Advance: <strong>{formatTk(order.advanceAmount)}</strong>
                        {typeof order.codDueAmount === "number"
                          ? ` · COD due: ${formatTk(order.codDueAmount)}`
                          : ""}
                      </p>
                    ) : null}
                    {order.paymentSenderNumber ? (
                      <p className="text-[12px] text-slate-600">
                        Sender: {order.paymentSenderNumber}
                      </p>
                    ) : null}
                    {order.paymentTransactionId ? (
                      <p className="text-[12px] text-slate-600">
                        TrxID:{" "}
                        <strong className="text-ink-900">
                          {order.paymentTransactionId}
                        </strong>
                      </p>
                    ) : null}
                  </div>
                </div>
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  );
}
