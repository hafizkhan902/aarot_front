"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getCartCount, getCartSubtotal, useCartStore } from "@/stores/cartStore";
import { useAccessToken, useCurrentUser } from "@/stores/authStore";
import { useAppDataStore } from "@/stores/appDataStore";
import { useExpressStore } from "@/stores/expressStore";
import { useSiteSettingsStore } from "@/stores/siteSettingsStore";
import { useToastStore } from "@/stores/toastStore";
import { ApiError, ordersApi } from "@/lib/api-client";
import type { PaymentMethod } from "@/lib/api-types";
import { useMounted } from "@/lib/useMounted";
import { formatPaymentMethod, formatTk } from "@/lib/format";
import { trackInitiateCheckout } from "@/lib/analytics";
import { ExpressBadge } from "@/components/ui/Badge";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { Button } from "@/components/ui/Button";
import { Input, Textarea } from "@/components/ui/Input";
import { EmptyState } from "@/components/ui/EmptyState";

const PAYMENT_OPTIONS: Array<{
  id: PaymentMethod;
  label: string;
  description: string;
}> = [
  {
    id: "bkash",
    label: "bKash",
    description: "Pay via bKash MFS and provide your sender number & TrxID.",
  },
  {
    id: "nagad",
    label: "Nagad",
    description: "Pay via Nagad MFS and provide your sender number & TrxID.",
  },
  {
    id: "cash_on_delivery",
    label: "Cash on Delivery",
    description: "Pay in cash upon wholesale delivery.",
  },
];

interface FieldErrors {
  street?: string;
  city?: string;
  postalCode?: string;
  country?: string;
  paymentSenderNumber?: string;
  paymentTransactionId?: string;
}

export function CheckoutClient() {
  const router = useRouter();
  const { items, serverSummary, clearCart } = useCartStore();
  const hydrated = useMounted();
  const accessToken = useAccessToken();
  const currentUser = useCurrentUser();
  const catalogProducts = useAppDataStore((s) => s.products);
  const expressEnabled = useExpressStore((s) => s.expressEnabled);
  const settings = useSiteSettingsStore((s) => s.settings);
  const showToast = useToastStore((s) => s.showToast);

  const [street, setStreet] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [country, setCountry] = useState("Bangladesh");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("bkash");
  const [paymentSenderNumber, setPaymentSenderNumber] = useState("");
  const [paymentTransactionId, setPaymentTransactionId] = useState("");
  const [poNumber, setPoNumber] = useState("");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const subtotal = serverSummary?.subtotal ?? getCartSubtotal(items);
  const totalSavings = serverSummary?.totalSavings ?? 0;
  const defaultShipping = settings?.defaultShippingFee ?? 70;
  const freeThreshold = settings?.freeShippingThreshold;
  const shippingFee =
    typeof freeThreshold === "number" && subtotal >= freeThreshold
      ? 0
      : defaultShipping;
  const orderIsExpress = expressEnabled || items.some((i) => Boolean(i.isExpress));
  const expressFee = orderIsExpress ? settings?.expressDeliveryFee ?? 0 : 0;
  const total = subtotal + shippingFee + expressFee;

  const computedCodAdvanceTotal = items.reduce((sum, item) => {
    const prodMatch = catalogProducts.find((p) => p.id === item.productId);
    const pct = item.codAdvancePercent ?? prodMatch?.codAdvancePercent ?? 0;
    if (pct <= 0) return sum;
    const lineTotal = item.unitPriceTk * item.quantity;
    return sum + Math.round(lineTotal * (pct / 100));
  }, 0);
  const codAdvanceTotal =
    typeof serverSummary?.codAdvanceTotal === "number"
      ? serverSummary.codAdvanceTotal
      : computedCodAdvanceTotal;
  const requiresCodAdvance =
    paymentMethod === "cash_on_delivery" && codAdvanceTotal > 0;
  const codDueOnDelivery = Math.max(0, total - codAdvanceTotal);
  const adminBkashNumber = settings?.codAdvanceBkashNumber?.trim() || "";

  useEffect(() => {
    if (!hydrated || !currentUser?.shippingAddress) return;
    const addr = currentUser.shippingAddress;
    setStreet((v) => v || addr.street || "");
    setCity((v) => v || addr.city || "");
    setState((v) => v || addr.state || "");
    setPostalCode((v) => v || addr.postalCode || "");
    setCountry((v) => v || addr.country || "Bangladesh");
  }, [hydrated, currentUser]);

  useEffect(() => {
    if (hydrated && items.length > 0) {
      trackInitiateCheckout({
        itemCount: getCartCount(items),
        subtotalTk: subtotal,
      });
    }
  }, [hydrated, items, subtotal]);

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setSubmitError("");

    if (!accessToken || !currentUser) {
      setSubmitError("Please sign in with your buyer account to submit an order.");
      return;
    }

    const nextErrors: FieldErrors = {};
    if (!street.trim()) nextErrors.street = "Enter street address.";
    if (!city.trim()) nextErrors.city = "Enter city.";
    if (!postalCode.trim()) nextErrors.postalCode = "Enter postal code.";
    if (!country.trim()) nextErrors.country = "Enter country.";

    const isMfs = paymentMethod === "bkash" || paymentMethod === "nagad";
    const needsSenderAndTrx = isMfs || requiresCodAdvance;
    if (needsSenderAndTrx) {
      const methodLabel = isMfs ? formatPaymentMethod(paymentMethod) : "bKash";
      const cleanNumber = paymentSenderNumber.trim();
      if (!cleanNumber) {
        nextErrors.paymentSenderNumber = `Enter the ${methodLabel} number you sent from.`;
      } else if (cleanNumber.replace(/\D/g, "").length < 8) {
        nextErrors.paymentSenderNumber = "Enter a valid mobile payment number.";
      }
      if (!paymentTransactionId.trim()) {
        nextErrors.paymentTransactionId = `Enter the ${methodLabel} Transaction ID (TrxID).`;
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      showToast("Please complete the required checkout details", "error");
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    try {
      const objectIdItems = items.filter((i) =>
        /^[0-9a-fA-F]{24}$/.test(i.productId)
      );

      const order = await ordersApi.create(accessToken, {
        ...(objectIdItems.length > 0
          ? {
              items: objectIdItems.map((i) => ({
                productId: i.productId,
                quantity: i.quantity,
                isExpress: Boolean(i.isExpress || expressEnabled),
              })),
            }
          : {}),
        isExpress: orderIsExpress,
        shippingAddress: {
          street: street.trim(),
          city: city.trim(),
          ...(state.trim() ? { state: state.trim() } : {}),
          postalCode: postalCode.trim(),
          country: country.trim(),
        },
        paymentMethod,
        ...(needsSenderAndTrx
          ? {
              paymentSenderNumber: paymentSenderNumber.trim(),
              paymentTransactionId: paymentTransactionId.trim(),
            }
          : {}),
        ...(poNumber.trim() ? { poNumber: poNumber.trim() } : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      });

      await clearCart(true);
      showToast(`Order ${order.orderNumber} placed`);
      router.push(
        order._id
          ? `/order-confirmation/${encodeURIComponent(order._id)}`
          : `/order-lookup?order=${encodeURIComponent(order.orderNumber)}`
      );
    } catch (err) {
      setIsSubmitting(false);
      const message =
        err instanceof ApiError
          ? err.message
          : "Order could not be submitted. Please check your connection and try again.";
      setSubmitError(message);
      showToast(message, "error");
    }
  };

  if (!hydrated) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-5 lg:px-6">
        <div className="h-64 rounded-[12px] border border-line-300 bg-surface animate-skeleton" />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-5 lg:px-6">
        <EmptyState
          title="No items in your cart"
          description="Add products before going to checkout."
          actionLabel="Browse catalog"
          actionHref="/category/all"
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-5 lg:px-6 lg:py-8">
      <Breadcrumb
        items={[
          { label: "Home", href: "/" },
          { label: "Cart", href: "/cart" },
          { label: "Checkout" },
        ]}
      />

      <div className="mb-6">
        <h1 className="text-[28px] text-ink-900 lg:text-[40px]">Checkout</h1>
        <p className="mt-1 text-[15px] text-slate-600">
          Review your shipping address, optional PO reference, and wholesale order
          summary.
        </p>
      </div>

      {!accessToken || !currentUser ? (
        <div className="mb-6 rounded-[12px] border border-green-600 bg-surface p-5">
          <h2 className="text-[18px] text-ink-900">
            Buyer sign-in required to place wholesale orders
          </h2>
          <p className="mt-1 text-[14px] text-slate-600">
            Your cart is saved. Sign in or register a buyer account to submit
            this order to the wholesale backend.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link
              href="/account/login"
              className="inline-flex min-h-[44px] items-center justify-center rounded-[8px] bg-marigold-400 px-5 text-[15px] font-semibold text-ink-900 hover:brightness-95"
            >
              Sign in to continue
            </Link>
            <Link
              href="/account/signup"
              className="inline-flex min-h-[44px] items-center justify-center rounded-[8px] border border-green-600 bg-surface px-5 text-[15px] font-semibold text-green-600 hover:bg-porcelain-100"
            >
              Register buyer account
            </Link>
          </div>
        </div>
      ) : null}

      {submitError ? (
        <div
          role="alert"
          className="mb-6 rounded-[8px] border border-brick-600 bg-surface p-4 text-[14px] font-semibold text-brick-600"
        >
          {submitError}
        </div>
      ) : null}

      <form
        onSubmit={handlePlaceOrder}
        noValidate
        className="grid grid-cols-1 gap-6 lg:grid-cols-12"
      >
        <div className="flex flex-col gap-6 lg:col-span-7">
          {currentUser ? (
            <section className="rounded-[12px] border border-line-300 bg-surface p-5 sm:p-6">
              <h2 className="text-[20px] text-ink-900">1. Buyer account</h2>
              <p className="mt-2 text-[14px] text-slate-600">
                Ordering as{" "}
                <strong className="text-ink-900">{currentUser.fullName}</strong>{" "}
                ({currentUser.companyName}) · {currentUser.email}
              </p>
              {currentUser.buyerStatus !== "approved" ? (
                <p className="mt-2 rounded-[8px] border border-line-300 bg-porcelain-100 px-3 py-2 text-[13px] text-ink-900">
                  Account status: <strong className="uppercase">{currentUser.buyerStatus}</strong>
                </p>
              ) : null}
            </section>
          ) : null}

          <section className="rounded-[12px] border border-line-300 bg-surface p-5 sm:p-6">
            <h2 className="text-[20px] text-ink-900">2. Shipping address</h2>
            <div className="mt-4 flex flex-col gap-4">
              <Input
                id="checkout-street"
                label="Street address"
                required
                placeholder="House 14, Road 7, Dhanmondi"
                value={street}
                onChange={(e) => setStreet(e.target.value)}
                error={errors.street}
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  id="checkout-city"
                  label="City"
                  required
                  placeholder="Dhaka"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  error={errors.city}
                />
                <Input
                  id="checkout-state"
                  label="State / Division (optional)"
                  placeholder="Dhaka Division"
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  id="checkout-postal"
                  label="Postal code"
                  required
                  placeholder="1205"
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  error={errors.postalCode}
                />
                <Input
                  id="checkout-country"
                  label="Country"
                  required
                  placeholder="Bangladesh"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  error={errors.country}
                />
              </div>
            </div>
          </section>

          <section className="rounded-[12px] border border-line-300 bg-surface p-5 sm:p-6">
            <h2 className="text-[20px] text-ink-900">3. Payment method</h2>
            <p className="mt-1 text-[13px] text-slate-600">
              Select how you want to pay for this wholesale order.
            </p>

            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {PAYMENT_OPTIONS.map((opt) => {
                const selected = paymentMethod === opt.id;
                return (
                  <label
                    key={opt.id}
                    className={[
                      "flex min-h-[44px] cursor-pointer flex-col justify-between rounded-[8px] border p-3.5 transition-colors duration-150",
                      selected
                        ? "border-green-600 bg-porcelain-100"
                        : "border-line-300 bg-surface hover:border-green-600",
                    ].join(" ")}
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="paymentMethod"
                        value={opt.id}
                        checked={selected}
                        onChange={() => {
                          setPaymentMethod(opt.id);
                          setErrors((prev) => ({
                            ...prev,
                            paymentSenderNumber: undefined,
                            paymentTransactionId: undefined,
                          }));
                        }}
                        className="h-4 w-4 accent-green-600"
                      />
                      <span className="text-[15px] font-semibold text-ink-900">
                        {opt.label}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[12px] leading-snug text-slate-600">
                      {opt.description}
                    </p>
                  </label>
                );
              })}
            </div>

            {paymentMethod === "bkash" || paymentMethod === "nagad" ? (
              <div className="mt-4 rounded-[8px] border border-line-300 bg-porcelain-100 p-4">
                <p className="text-[13px] font-semibold text-ink-900">
                  {formatPaymentMethod(paymentMethod)} Payment Details
                </p>
                <p className="mt-0.5 text-[12px] text-slate-600">
                  Send your payment via {formatPaymentMethod(paymentMethod)}
                  {settings?.contactPhone
                    ? ` (Support / Helpline: ${settings.contactPhone})`
                    : ""}
                  , then enter the sender mobile number and Transaction ID (TrxID) below.
                </p>

                <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Input
                    id="checkout-payment-sender"
                    label={`${formatPaymentMethod(paymentMethod)} sender number`}
                    type="tel"
                    required
                    placeholder="e.g., 01712345678"
                    value={paymentSenderNumber}
                    onChange={(e) => setPaymentSenderNumber(e.target.value)}
                    error={errors.paymentSenderNumber}
                  />
                  <Input
                    id="checkout-payment-trxid"
                    label="Transaction ID (TrxID)"
                    required
                    placeholder="e.g., BM89X2K1LP"
                    value={paymentTransactionId}
                    onChange={(e) => setPaymentTransactionId(e.target.value)}
                    error={errors.paymentTransactionId}
                  />
                </div>
              </div>
            ) : requiresCodAdvance ? (
              <div className="mt-4 rounded-[8px] border border-green-600 bg-porcelain-100 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[14px] font-semibold text-ink-900">
                    bKash Advance Required for Cash on Delivery
                  </p>
                  <span className="font-price text-[16px] text-green-600">
                    Advance: {formatTk(codAdvanceTotal)}
                  </span>
                </div>
                <p className="mt-1 text-[13px] text-slate-600">
                  Selected product(s) require a partial advance before confirming
                  your COD order. Remaining balance on delivery:{" "}
                  <strong className="text-ink-900">
                    {formatTk(codDueOnDelivery)}
                  </strong>
                  .
                </p>

                {adminBkashNumber ? (
                  <div className="mt-3 rounded-[8px] border border-line-300 bg-surface px-3.5 py-2.5 text-[13px] text-ink-900">
                    Send{" "}
                    <strong className="font-price text-[15px] text-green-600">
                      {formatTk(codAdvanceTotal)}
                    </strong>{" "}
                    to bKash number:{" "}
                    <strong className="font-price text-[15px] tracking-wide text-ink-900">
                      {adminBkashNumber}
                    </strong>
                  </div>
                ) : (
                  <div className="mt-3 rounded-[8px] border border-brick-600 bg-surface px-3.5 py-2.5 text-[13px] text-brick-600">
                    Store bKash advance number is not configured yet in Website
                    Settings{settings?.contactPhone ? ` (Support: ${settings.contactPhone})` : ""}.
                  </div>
                )}

                <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Input
                    id="checkout-payment-sender"
                    label="Your bKash sender number"
                    type="tel"
                    required
                    placeholder="e.g., 01712345678"
                    value={paymentSenderNumber}
                    onChange={(e) => setPaymentSenderNumber(e.target.value)}
                    error={errors.paymentSenderNumber}
                  />
                  <Input
                    id="checkout-payment-trxid"
                    label="bKash Transaction ID (TrxID)"
                    required
                    placeholder="e.g., BM89X2K1LP"
                    value={paymentTransactionId}
                    onChange={(e) => setPaymentTransactionId(e.target.value)}
                    error={errors.paymentTransactionId}
                  />
                </div>
              </div>
            ) : null}
          </section>

          <section className="rounded-[12px] border border-line-300 bg-surface p-5 sm:p-6">
            <h2 className="text-[20px] text-ink-900">4. Order reference &amp; notes</h2>
            <div className="mt-4 flex flex-col gap-4">
              <Input
                id="checkout-po"
                label="Purchase Order (PO) number (optional)"
                placeholder="e.g., PO-2026-019"
                value={poNumber}
                onChange={(e) => setPoNumber(e.target.value)}
              />
              <Textarea
                id="checkout-notes"
                label="Order notes (optional)"
                placeholder="Delivery instructions or packing notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </section>
        </div>

        <aside className="h-fit rounded-[12px] border border-line-300 bg-surface p-5 sm:p-6 lg:sticky lg:top-24 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-[20px] text-ink-900">Order summary</h2>
              {orderIsExpress ? <ExpressBadge /> : null}
            </div>
            <Link
              href="/cart"
              className="text-[14px] font-semibold text-green-600 hover:underline"
            >
              Edit cart
            </Link>
          </div>

          <ul className="mt-4 divide-y divide-line-300 border-t border-line-300">
            {items.map((item) => {
              const prodMatch = catalogProducts.find(
                (p) => p.id === item.productId
              );
              const advPct =
                item.codAdvancePercent ?? prodMatch?.codAdvancePercent ?? 0;
              const lineTotal = item.unitPriceTk * item.quantity;
              const advAmt =
                advPct > 0 ? Math.round(lineTotal * (advPct / 100)) : 0;

              return (
                <li
                  key={`${item.productId}-${item.variantId ?? "default"}`}
                  className="flex items-start justify-between gap-3 py-3 text-[14px]"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-ink-900">
                      {item.name} × {item.quantity}
                    </p>
                    {item.variantLabel ? (
                      <p className="text-[12px] text-slate-600">
                        {item.variantLabel}
                      </p>
                    ) : null}
                    {advPct > 0 ? (
                      <p className="text-[12px] text-green-600">
                        COD advance ({advPct}%): {formatTk(advAmt)}
                      </p>
                    ) : null}
                  </div>
                  <span className="shrink-0 font-semibold text-ink-900">
                    {formatTk(lineTotal)}
                  </span>
                </li>
              );
            })}
          </ul>

          <div className="mt-2 flex flex-col gap-2 border-t border-line-300 pt-4 text-[15px]">
            <div className="flex justify-between">
              <span className="text-slate-600">Subtotal</span>
              <span className="font-semibold text-ink-900">
                {formatTk(subtotal)}
              </span>
            </div>
            {totalSavings > 0 ? (
              <div className="flex justify-between text-green-600">
                <span>Tier savings</span>
                <span className="font-semibold">−{formatTk(totalSavings)}</span>
              </div>
            ) : null}
            <div className="flex justify-between">
              <span className="text-slate-600">Estimated shipping</span>
              <span className="font-semibold text-ink-900">
                {shippingFee === 0 ? "Free" : formatTk(shippingFee)}
              </span>
            </div>
            {orderIsExpress ? (
              <div className="flex justify-between text-green-600">
                <span className="font-semibold">Express delivery fee</span>
                <span className="font-semibold">
                  {expressFee === 0 ? "Free" : formatTk(expressFee)}
                </span>
              </div>
            ) : null}
            <div className="mt-2 flex items-baseline justify-between border-t border-line-300 pt-3">
              <span className="text-[16px] font-semibold text-ink-900">
                Estimated total
              </span>
              <span className="font-price text-[24px] text-ink-900">
                {formatTk(total)}
              </span>
            </div>
            {requiresCodAdvance ? (
              <div className="mt-1 flex flex-col gap-1 rounded-[8px] border border-line-300 bg-porcelain-100 p-3 text-[13px]">
                <div className="flex justify-between text-green-600">
                  <span className="font-semibold">bKash advance due now</span>
                  <span className="font-price font-semibold">
                    {formatTk(codAdvanceTotal)}
                  </span>
                </div>
                <div className="flex justify-between text-ink-900">
                  <span>Payable on delivery (COD)</span>
                  <span className="font-price font-semibold">
                    {formatTk(codDueOnDelivery)}
                  </span>
                </div>
              </div>
            ) : null}
          </div>

          <div className="mt-5">
            <Button
              type="submit"
              variant="primary"
              fullWidth
              isLoading={isSubmitting}
              disabled={!accessToken}
            >
              Place Order — {formatTk(total)}
            </Button>
          </div>
        </aside>
      </form>
    </div>
  );
}
