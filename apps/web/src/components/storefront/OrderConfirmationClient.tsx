"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, MessageCircle } from "lucide-react";
import { useAccessToken, useCurrentUser } from "@/stores/authStore";
import { useSiteSettingsStore } from "@/stores/siteSettingsStore";
import { ApiError, ordersApi } from "@/lib/api-client";
import type { BuyerOrder } from "@/lib/api-types";
import {
  buildWhatsAppUrl,
  formatPaymentMethod,
  formatShortDate,
  formatTk,
} from "@/lib/format";
import { trackPurchase } from "@/lib/analytics";
import { ExpressBadge, OrderStatusBadge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";

export function OrderConfirmationClient({ code }: { code: string }) {
  const orderId = decodeURIComponent(code);
  const accessToken = useAccessToken();
  const currentUser = useCurrentUser();
  const settings = useSiteSettingsStore((s) => s.settings);
  const [order, setOrder] = useState<BuyerOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (!accessToken) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    ordersApi
      .getById(accessToken, orderId)
      .then((res) => {
        if (!cancelled) {
          setOrder(res);
          setErrorMessage("");
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMessage(
            err instanceof ApiError
              ? err.message
              : "Could not load order details."
          );
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken, orderId]);

  useEffect(() => {
    if (!order) return;
    trackPurchase({
      orderNumber: order.orderNumber,
      totalTk: order.totalAmount,
      itemIds: order.items.map((i) => i.product),
    });
  }, [order]);

  if (loading) {
    return (
      <div className="mx-auto max-w-[760px] px-4 py-8 sm:px-5">
        <div className="h-64 rounded-[12px] border border-line-300 bg-surface animate-skeleton" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="mx-auto max-w-[760px] px-4 py-8 sm:px-5">
        <EmptyState
          title="Order details unavailable"
          description={
            errorMessage ||
            "Sign in with your buyer account or open Order Lookup to view your order status."
          }
          actionLabel="Go to Order Lookup"
          actionHref="/order-lookup"
        />
      </div>
    );
  }

  const currencySymbol = settings?.currencySymbol || "Tk";
  const messageLines = [
    `Hello ${settings?.siteName || "Aarot"}, I placed wholesale order ${order.orderNumber}:`,
    currentUser ? `Company: ${currentUser.companyName} (${currentUser.fullName})` : "",
    ...order.items.map(
      (item, idx) =>
        `${idx + 1}. ${item.name} (${item.sku}) × ${item.quantity} — ${formatTk(item.lineTotal, currencySymbol)}`
    ),
    `Total: ${formatTk(order.totalAmount, currencySymbol)}`,
    `Payment: ${formatPaymentMethod(order.paymentMethod)}${
      order.paymentTransactionId ? ` (TrxID: ${order.paymentTransactionId})` : ""
    }`,
    order.poNumber ? `PO #: ${order.poNumber}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const whatsAppUrl = buildWhatsAppUrl(
    settings?.socialLinks?.whatsapp,
    messageLines
  );

  return (
    <div className="mx-auto max-w-[760px] px-4 py-6 sm:px-5 lg:py-10">
      <div className="rounded-[12px] border border-line-300 bg-surface p-5 sm:p-8">
        <div className="flex items-start gap-3">
          <CheckCircle2
            className="mt-1 h-7 w-7 shrink-0 text-green-600"
            aria-hidden="true"
          />
          <div>
            <p className="text-[13px] font-semibold uppercase tracking-wide text-green-600">
              Order received
            </p>
            <h1 className="mt-1 text-[26px] leading-tight text-ink-900 sm:text-[34px]">
              Thank you{currentUser ? `, ${currentUser.fullName}` : ""}
            </h1>
            <p className="mt-2 text-[15px] text-slate-600">
              Your wholesale order is recorded. Track live status anytime in
              your account or Order Lookup.
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-line-300 bg-porcelain-100 px-4 py-3">
          <div>
            <p className="text-[12px] text-slate-600">Order number</p>
            <p className="font-price text-[20px] text-ink-900">
              {order.orderNumber}
            </p>
          </div>
          <div className="text-right">
            <p className="mb-1 text-[12px] text-slate-600">
              Placed on {formatShortDate(order.createdAt)}
            </p>
            <div className="flex flex-wrap items-center justify-end gap-2">
              {order.isExpress ? <ExpressBadge /> : null}
              <OrderStatusBadge status={order.status} />
            </div>
          </div>
        </div>

        <div className="mt-6 rounded-[8px] border border-line-300 bg-surface p-4">
          <h2 className="text-[18px] text-ink-900">Next steps</h2>
          <p className="mt-1.5 text-[14px] text-slate-600">
            Order status lifecycle:{" "}
            <strong className="text-ink-900">Pending</strong> →{" "}
            <strong className="text-ink-900">Confirmed</strong> →{" "}
            <strong className="text-ink-900">Processing</strong> →{" "}
            <strong className="text-ink-900">Shipped</strong> →{" "}
            <strong className="text-ink-900">Delivered</strong>.
          </p>
          {whatsAppUrl ? (
            <a
              href={whatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[8px] bg-marigold-400 px-5 py-2.5 text-[16px] font-semibold text-ink-900 transition-colors duration-150 hover:brightness-95"
            >
              <MessageCircle className="h-5 w-5" aria-hidden="true" />
              Message Owner on WhatsApp
            </a>
          ) : null}
        </div>

        <div className="mt-6 border-t border-line-300 pt-5">
          <h2 className="text-[18px] text-ink-900">Order summary</h2>
          <ul className="mt-3 divide-y divide-line-300 text-[14px]">
            {order.items.map((item, idx) => (
              <li
                key={`${item.product}-${idx}`}
                className="flex justify-between gap-3 py-2.5"
              >
                <div>
                  <p className="font-semibold text-ink-900">
                    {item.name} × {item.quantity}
                  </p>
                  <p className="text-[12px] text-slate-600">
                    SKU: {item.sku} ·{" "}
                    {formatTk(item.appliedUnitPrice, currencySymbol)} / {item.unit}
                  </p>
                </div>
                <span className="shrink-0 font-semibold text-ink-900">
                  {formatTk(item.lineTotal, currencySymbol)}
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-2 flex flex-col gap-1.5 border-t border-line-300 pt-3 text-[14px]">
            <div className="flex justify-between">
              <span className="text-slate-600">Subtotal</span>
              <span>{formatTk(order.subtotal, currencySymbol)}</span>
            </div>
            {order.totalSavings > 0 ? (
              <div className="flex justify-between text-green-600">
                <span>Tier savings</span>
                <span>−{formatTk(order.totalSavings, currencySymbol)}</span>
              </div>
            ) : null}
            <div className="flex justify-between">
              <span className="text-slate-600">Shipping fee</span>
              <span>{formatTk(order.shippingFee, currencySymbol)}</span>
            </div>
            {order.expressFee && order.expressFee > 0 ? (
              <div className="flex justify-between text-green-600">
                <span>Express delivery fee</span>
                <span>{formatTk(order.expressFee, currencySymbol)}</span>
              </div>
            ) : null}
            <div className="mt-1 flex justify-between border-t border-line-300 pt-2 text-[16px]">
              <span className="font-semibold text-ink-900">Total</span>
              <span className="font-price text-[20px] text-ink-900">
                {formatTk(order.totalAmount, currencySymbol)}
              </span>
            </div>
          </div>

          <dl className="mt-5 grid grid-cols-1 gap-3 border-t border-line-300 pt-4 text-[14px] sm:grid-cols-2">
            <div>
              <dt className="text-slate-600">Shipping address</dt>
              <dd className="font-semibold text-ink-900">
                {order.shippingAddress.street}, {order.shippingAddress.city}
                {order.shippingAddress.state
                  ? `, ${order.shippingAddress.state}`
                  : ""}{" "}
                {order.shippingAddress.postalCode}, {order.shippingAddress.country}
              </dd>
            </div>
            <div>
              <dt className="text-slate-600">Payment method</dt>
              <dd className="font-semibold text-ink-900">
                {formatPaymentMethod(order.paymentMethod)}
                {order.advanceAmount && order.advanceAmount > 0
                  ? ` · Advance paid: ${formatTk(order.advanceAmount, currencySymbol)}`
                  : ""}
                {order.codDueAmount && order.codDueAmount > 0
                  ? ` · COD due: ${formatTk(order.codDueAmount, currencySymbol)}`
                  : ""}
                {order.paymentSenderNumber
                  ? ` · From: ${order.paymentSenderNumber}`
                  : ""}
                {order.paymentTransactionId
                  ? ` · TrxID: ${order.paymentTransactionId}`
                  : ""}
              </dd>
            </div>
            {order.poNumber ? (
              <div>
                <dt className="text-slate-600">PO Number</dt>
                <dd className="font-semibold text-ink-900">{order.poNumber}</dd>
              </div>
            ) : null}
          </dl>
        </div>

        <div className="mt-6 flex flex-col gap-2.5 border-t border-line-300 pt-5 sm:flex-row">
          <Link
            href="/account"
            className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-[8px] border border-green-600 bg-surface px-4 text-[15px] font-semibold text-green-600 hover:bg-porcelain-100"
          >
            View all my orders
          </Link>
          <Link
            href="/"
            className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-[8px] border border-line-300 bg-surface px-4 text-[15px] font-semibold text-ink-900 hover:bg-porcelain-100"
          >
            Continue shopping
          </Link>
        </div>
      </div>
    </div>
  );
}
