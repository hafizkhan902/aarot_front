"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Building2, LogOut, MapPin, Package, User } from "lucide-react";
import { useAccessToken, useAuthStore, useCurrentUser } from "@/stores/authStore";
import { useCartStore } from "@/stores/cartStore";
import { useToastStore } from "@/stores/toastStore";
import { ApiError, ordersApi } from "@/lib/api-client";
import type { ApiUser, BuyerOrder } from "@/lib/api-types";
import { useMounted } from "@/lib/useMounted";
import { formatPaymentMethod, formatShortDate, formatTk } from "@/lib/format";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import {
  BuyerStatusBadge,
  ExpressBadge,
  OrderStatusBadge,
} from "@/components/ui/Badge";

export default function CustomerProfilePage() {
  const router = useRouter();
  const hydrated = useMounted();
  const accessToken = useAccessToken();
  const currentUser = useCurrentUser();
  const refreshMe = useAuthStore((s) => s.refreshMe);
  const updateProfile = useAuthStore((s) => s.updateProfile);
  const logout = useAuthStore((s) => s.logout);
  const clearCart = useCartStore((s) => s.clearCart);
  const showToast = useToastStore((s) => s.showToast);

  const [orders, setOrders] = useState<BuyerOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);

  const loadOrders = useCallback(async (token: string) => {
    setOrdersLoading(true);
    try {
      const res = await ordersApi.list(token, { page: 1, limit: 20 });
      setOrders(res.items);
    } catch {
      // ignore load failure on initial render
    } finally {
      setOrdersLoading(false);
    }
  }, []);

  const currentUserId = currentUser?._id;

  useEffect(() => {
    if (!hydrated) return;
    if (!accessToken || !currentUserId) {
      router.replace("/account/login");
      return;
    }
    if (currentUser?.role === "seller") {
      router.replace("/seller");
      return;
    }
    refreshMe();
    loadOrders(accessToken);
  }, [
    hydrated,
    accessToken,
    currentUserId,
    currentUser?.role,
    router,
    refreshMe,
    loadOrders,
  ]);

  if (!hydrated || !currentUser || !accessToken) {
    return (
      <div className="mx-auto max-w-[1040px] px-4 py-8 sm:px-5 lg:px-6">
        <div className="h-56 rounded-[12px] border border-line-300 bg-surface animate-skeleton" />
      </div>
    );
  }

  const handleCancelOrder = async (orderId: string) => {
    try {
      const updated = await ordersApi.cancel(accessToken, orderId);
      setOrders((prev) => prev.map((o) => (o._id === updated._id ? updated : o)));
      showToast(`Order ${updated.orderNumber} cancelled`);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Could not cancel order",
        "error"
      );
    }
  };

  return (
    <ProfileDashboard
      key={currentUser._id}
      user={currentUser}
      orders={orders}
      ordersLoading={ordersLoading}
      onSave={async (dto) => {
        const res = await updateProfile(dto);
        if (res.ok) {
          showToast("Profile updated via API");
        } else {
          showToast(res.error || "Update failed", "error");
        }
      }}
      onCancelOrder={handleCancelOrder}
      onLogout={() => {
        logout();
        clearCart();
        showToast("Signed out");
        router.push("/");
      }}
    />
  );
}

function ProfileDashboard({
  user,
  orders,
  ordersLoading,
  onSave,
  onCancelOrder,
  onLogout,
}: {
  user: ApiUser;
  orders: BuyerOrder[];
  ordersLoading: boolean;
  onSave: (dto: {
    fullName?: string;
    companyName?: string;
    taxId?: string;
    phone?: string;
    shippingAddress?: {
      street: string;
      city: string;
      state?: string;
      postalCode: string;
      country: string;
    };
  }) => Promise<void>;
  onCancelOrder: (orderId: string) => Promise<void>;
  onLogout: () => void;
}) {
  const [fullName, setFullName] = useState(user.fullName);
  const [companyName, setCompanyName] = useState(user.companyName);
  const [taxId, setTaxId] = useState(user.taxId ?? "");
  const [phone, setPhone] = useState(user.phone ?? "");
  const [street, setStreet] = useState(user.shippingAddress?.street ?? "");
  const [city, setCity] = useState(user.shippingAddress?.city ?? "");
  const [state, setState] = useState(user.shippingAddress?.state ?? "");
  const [postalCode, setPostalCode] = useState(user.shippingAddress?.postalCode ?? "");
  const [country, setCountry] = useState(user.shippingAddress?.country ?? "Bangladesh");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 2) return;
    setSaving(true);
    const hasAddress = Boolean(
      street.trim() && city.trim() && postalCode.trim() && country.trim()
    );
    await onSave({
      fullName: fullName.trim(),
      companyName: companyName.trim(),
      ...(taxId.trim() ? { taxId: taxId.trim() } : {}),
      ...(phone.trim() ? { phone: phone.trim() } : {}),
      ...(hasAddress
        ? {
            shippingAddress: {
              street: street.trim(),
              city: city.trim(),
              ...(state.trim() ? { state: state.trim() } : {}),
              postalCode: postalCode.trim(),
              country: country.trim(),
            },
          }
        : {}),
    });
    setSaving(false);
  };

  return (
    <div className="mx-auto max-w-[1040px] px-4 py-6 sm:px-5 lg:px-6 lg:py-8">
      <Breadcrumb
        items={[
          { label: "Home", href: "/" },
          { label: "My Profile" },
        ]}
      />

      {/* Profile Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-[12px] border border-line-300 bg-surface p-5 sm:p-6">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-green-600 bg-porcelain-100 text-green-600">
            <User className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-[24px] leading-tight text-ink-900 sm:text-[28px]">
                {user.fullName}
              </h1>
              <BuyerStatusBadge status={user.buyerStatus} />
            </div>
            <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[14px] text-slate-600">
              <span className="inline-flex items-center gap-1">
                <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                {user.companyName}
              </span>
              <span>·</span>
              <span>{user.email}</span>
              {user.phone ? (
                <>
                  <span>·</span>
                  <span>{user.phone}</span>
                </>
              ) : null}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {user.role === "admin" ? (
            <Link
              href="/admin/orders"
              className="inline-flex min-h-[44px] items-center rounded-[8px] border border-green-600 bg-surface px-4 text-[14px] font-semibold text-green-600 hover:bg-porcelain-100"
            >
              Open Admin
            </Link>
          ) : user.role === "seller" ? (
            <Link
              href="/seller"
              className="inline-flex min-h-[44px] items-center rounded-[8px] border border-green-600 bg-surface px-4 text-[14px] font-semibold text-green-600 hover:bg-porcelain-100"
            >
              Open Seller Portal
            </Link>
          ) : null}
          <Button variant="secondary" size="sm" onClick={onLogout}>
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Sign out</span>
          </Button>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Update Profile (PATCH /api/v1/users/me) */}
        <section className="rounded-[12px] border border-line-300 bg-surface p-5 sm:p-6 lg:col-span-5">
          <div className="flex items-center gap-2 border-b border-line-300 pb-3">
            <MapPin className="h-4 w-4 text-green-600" aria-hidden="true" />
            <h2 className="text-[20px] text-ink-900">Business &amp; shipping profile</h2>
          </div>

          <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3.5">
            <Input
              id="profile-fullname"
              label="Full name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
            <Input
              id="profile-company"
              label="Company name"
              required
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
            />
            <Input
              id="profile-email"
              label="Email"
              value={user.email}
              disabled
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                id="profile-phone"
                label="Phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
              <Input
                id="profile-taxid"
                label="Tax ID / BIN"
                value={taxId}
                onChange={(e) => setTaxId(e.target.value)}
              />
            </div>

            <div className="border-t border-line-300 pt-3">
              <p className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-slate-600">
                Shipping address
              </p>
              <div className="flex flex-col gap-3">
                <Input
                  id="profile-street"
                  label="Street"
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <Input
                    id="profile-city"
                    label="City"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                  />
                  <Input
                    id="profile-state"
                    label="State"
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <Input
                    id="profile-postal"
                    label="Postal code"
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                  />
                  <Input
                    id="profile-country"
                    label="Country"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <Button type="submit" variant="primary" fullWidth isLoading={saving}>
              Save profile
            </Button>
          </form>
        </section>

        {/* Right: Order History (GET /api/v1/orders) */}
        <section className="rounded-[12px] border border-line-300 bg-surface p-5 sm:p-6 lg:col-span-7">
          <div className="flex items-center justify-between gap-2 border-b border-line-300 pb-3">
            <div className="flex items-center gap-2">
              <Package className="h-4 w-4 text-green-600" aria-hidden="true" />
              <h2 className="text-[20px] text-ink-900">
                My orders ({orders.length})
              </h2>
            </div>
            <Link
              href="/order-lookup"
              className="text-[13px] font-semibold text-green-600 hover:underline"
            >
              Order lookup
            </Link>
          </div>

          {ordersLoading ? (
            <div className="mt-4 h-32 rounded-[8px] bg-porcelain-100 animate-skeleton" />
          ) : orders.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-[15px] font-semibold text-ink-900">
                No wholesale orders yet
              </p>
              <p className="mt-1 text-[14px] text-slate-600">
                Browse the catalog to place your first wholesale order.
              </p>
              <Link
                href="/category/all"
                className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-[8px] border border-green-600 bg-surface px-5 text-[14px] font-semibold text-green-600 hover:bg-porcelain-100"
              >
                Browse catalog
              </Link>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-line-300">
              {orders.map((order) => (
                <li key={order._id} className="py-4 first:pt-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <Link
                        href={`/order-confirmation/${encodeURIComponent(order._id)}`}
                        className="font-price text-[17px] text-green-600 hover:underline"
                      >
                        {order.orderNumber}
                      </Link>
                      <p className="text-[12px] text-slate-600">
                        {formatShortDate(order.createdAt)} · {order.items.length}{" "}
                        {order.items.length === 1 ? "line" : "lines"} ·{" "}
                        {formatPaymentMethod(order.paymentMethod)}
                        {order.paymentTransactionId
                          ? ` (TrxID: ${order.paymentTransactionId})`
                          : ""}
                        {order.poNumber ? ` · PO: ${order.poNumber}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span className="font-price text-[17px] text-ink-900">
                        {formatTk(order.totalAmount)}
                      </span>
                      {order.isExpress ? <ExpressBadge /> : null}
                      <OrderStatusBadge status={order.status} />
                    </div>
                  </div>
                  <p className="mt-1.5 text-[13px] text-slate-600">
                    {order.items.map((i) => `${i.name} × ${i.quantity}`).join(", ")}
                  </p>
                  {(order.status === "pending" || order.status === "confirmed") && (
                    <div className="mt-2">
                      <button
                        type="button"
                        onClick={() => onCancelOrder(order._id)}
                        className="text-[12px] font-semibold text-brick-600 hover:underline cursor-pointer"
                      >
                        Cancel order
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
