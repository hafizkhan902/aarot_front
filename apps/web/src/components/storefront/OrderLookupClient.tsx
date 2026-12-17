"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { useAccessToken } from "@/stores/authStore";
import { useToastStore } from "@/stores/toastStore";
import { ApiError, ordersApi } from "@/lib/api-client";
import type { ApiOrderStatus, BuyerOrder } from "@/lib/api-types";
import { formatPaymentMethod, formatShortDate, formatTk } from "@/lib/format";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { ExpressBadge, OrderStatusBadge } from "@/components/ui/Badge";

const STEPS: { key: ApiOrderStatus; label: string; hint: string }[] = [
  { key: "pending", label: "Pending", hint: "Order submitted and awaiting confirmation" },
  { key: "confirmed", label: "Confirmed", hint: "Wholesale stock confirmed" },
  { key: "processing", label: "Processing", hint: "Packing & wholesale invoice preparation" },
  { key: "shipped", label: "Shipped", hint: "Dispatched to delivery carrier" },
  { key: "delivered", label: "Delivered", hint: "Order delivered to buyer" },
];

export function OrderLookupClient() {
  const accessToken = useAccessToken();
  const showToast = useToastStore((s) => s.showToast);

  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [notFound, setNotFound] = useState(false);
  const [loading, setLoading] = useState(false);
  const [foundOrder, setFoundOrder] = useState<BuyerOrder | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotFound(false);
    setError("");

    const trimmed = query.trim();
    if (!trimmed) {
      setError("Enter your order number or order ID.");
      return;
    }

    if (!accessToken) {
      setError("Please sign in to look up your orders.");
      return;
    }

    setLoading(true);
    try {
      let match: BuyerOrder | null = null;
      if (/^[0-9a-fA-F]{24}$/.test(trimmed)) {
        match = await ordersApi.getById(accessToken, trimmed);
      } else {
        const res = await ordersApi.list(accessToken, {
          page: 1,
          limit: 20,
          search: trimmed,
        });
        match =
          res.items.find(
            (o) => o.orderNumber.toUpperCase() === trimmed.toUpperCase()
          ) ??
          res.items[0] ??
          null;
      }

      if (!match) {
        setFoundOrder(null);
        setNotFound(true);
      } else {
        setFoundOrder(match);
      }
    } catch (err) {
      setFoundOrder(null);
      if (err instanceof ApiError && err.status === 404) {
        setNotFound(true);
      } else {
        setError(err instanceof ApiError ? err.message : "Lookup failed.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = async () => {
    if (!accessToken || !foundOrder) return;
    try {
      const updated = await ordersApi.cancel(accessToken, foundOrder._id);
      setFoundOrder(updated);
      showToast(`Order ${updated.orderNumber} cancelled`);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Could not cancel order",
        "error"
      );
    }
  };

  const activeStepIdx = foundOrder
    ? STEPS.findIndex((s) => s.key === foundOrder.status)
    : -1;

  return (
    <div className="mx-auto max-w-[720px] px-4 py-6 sm:px-5 lg:py-10">
      <Breadcrumb
        items={[
          { label: "Home", href: "/" },
          { label: "Order Lookup" },
        ]}
      />

      <div className="rounded-[12px] border border-line-300 bg-surface p-5 sm:p-8">
        <h1 className="text-[28px] text-ink-900 lg:text-[36px]">
          Track your order
        </h1>
        <p className="mt-1.5 text-[15px] text-slate-600">
          Search your wholesale order by order number, PO number, or order ID.
        </p>

        {!accessToken ? (
          <div className="mt-4 rounded-[8px] border border-line-300 bg-porcelain-100 p-4 text-[14px]">
            <p className="text-ink-900">
              Sign in with your buyer account to track orders.
            </p>
            <Link
              href="/account/login"
              className="mt-2 inline-block font-semibold text-green-600 hover:underline"
            >
              Go to Sign In →
            </Link>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} noValidate className="mt-5 flex flex-col gap-4">
          <Input
            id="lookup-query"
            label="Order number, PO number, or Order ID"
            required
            placeholder="e.g., ORD-2026-0001"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            error={error}
          />
          <Button type="submit" variant="primary" fullWidth isLoading={loading}>
            Check order status
          </Button>
        </form>

        {notFound ? (
          <div
            role="alert"
            className="mt-5 rounded-[8px] border border-brick-600 bg-surface p-4 text-[14px] text-brick-600"
          >
            No matching order was found on your account.
          </div>
        ) : null}

        {foundOrder ? (
          <div className="mt-6 border-t border-line-300 pt-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[12px] text-slate-600">Order number</p>
                <p className="font-price text-[20px] text-ink-900">
                  {foundOrder.orderNumber}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {foundOrder.isExpress ? <ExpressBadge /> : null}
                <OrderStatusBadge status={foundOrder.status} />
              </div>
            </div>

            {foundOrder.status === "cancelled" ? (
              <div className="mt-4 rounded-[8px] border border-brick-600 bg-porcelain-100 p-4 text-[14px] text-brick-600">
                This order was cancelled.
              </div>
            ) : (
              <ol className="mt-5 flex flex-col gap-3">
                {STEPS.map((step, idx) => {
                  const done = idx <= activeStepIdx;
                  return (
                    <li
                      key={step.key}
                      className="flex items-start gap-3 rounded-[8px] border border-line-300 bg-porcelain-100/60 p-3"
                    >
                      <span
                        className={[
                          "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[12px] font-bold",
                          done
                            ? "border-green-600 bg-green-600 text-white"
                            : "border-line-300 bg-surface text-slate-600",
                        ].join(" ")}
                      >
                        {done ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                      </span>
                      <div>
                        <p className="text-[14px] font-semibold text-ink-900">
                          {step.label}
                        </p>
                        <p className="text-[13px] text-slate-600">{step.hint}</p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}

            <div className="mt-5 border-t border-line-300 pt-4 text-[14px]">
              <p className="mb-2 font-semibold text-ink-900">
                Items ({foundOrder.items.length}) — Updated{" "}
                {formatShortDate(foundOrder.updatedAt)}
              </p>
              <ul className="divide-y divide-line-300">
                {foundOrder.items.map((item, i) => (
                  <li key={`${item.product}-${i}`} className="flex justify-between py-2">
                    <span className="text-ink-900">
                      {item.name} × {item.quantity}
                    </span>
                    <span className="font-semibold text-ink-900">
                      {formatTk(item.lineTotal)}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-2 flex justify-between border-t border-line-300 pt-2.5 text-[16px]">
                <span className="font-semibold text-ink-900">Total</span>
                <span className="font-price text-[18px] text-ink-900">
                  {formatTk(foundOrder.totalAmount)}
                </span>
              </div>
              <p className="mt-2 text-[13px] text-slate-600">
                Payment:{" "}
                <strong className="text-ink-900">
                  {formatPaymentMethod(foundOrder.paymentMethod)}
                </strong>
                {foundOrder.advanceAmount && foundOrder.advanceAmount > 0
                  ? ` · Advance: ${formatTk(foundOrder.advanceAmount)}`
                  : ""}
                {foundOrder.codDueAmount && foundOrder.codDueAmount > 0
                  ? ` · COD due: ${formatTk(foundOrder.codDueAmount)}`
                  : ""}
                {foundOrder.paymentSenderNumber
                  ? ` · From ${foundOrder.paymentSenderNumber}`
                  : ""}
                {foundOrder.paymentTransactionId
                  ? ` · TrxID: ${foundOrder.paymentTransactionId}`
                  : ""}
              </p>

              {(foundOrder.status === "pending" ||
                foundOrder.status === "confirmed") && (
                <div className="mt-4">
                  <Button
                    variant="danger-outline"
                    size="sm"
                    onClick={handleCancel}
                  >
                    Cancel order
                  </Button>
                </div>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
