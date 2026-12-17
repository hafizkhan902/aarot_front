"use client";

import React, { use, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ExternalLink,
  KeyRound,
  MapPin,
  Package,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Store,
  Trash2,
  UserPlus,
} from "lucide-react";
import { useAccessToken, useIsAdmin } from "@/stores/authStore";
import { useToastStore } from "@/stores/toastStore";
import {
  ApiError,
  adminProductsApi,
  adminSellersApi,
} from "@/lib/api-client";
import type {
  AdminProduct,
  ApiSeller,
  SellerInsights,
  SellerLocation,
} from "@/lib/api-types";
import { useMounted } from "@/lib/useMounted";
import { formatShortDate, formatTk } from "@/lib/format";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Input";
import { ExpressBadge, OrderStatusBadge } from "@/components/ui/Badge";
import {
  OsmLocationPicker,
  buildGoogleMapsUrl,
  formatSellerLocationText,
} from "@/components/ui/OsmLocationPicker";

export default function AdminSellerProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const hydrated = useMounted();
  const accessToken = useAccessToken();
  const isAdmin = useIsAdmin();
  const showToast = useToastStore((s) => s.showToast);

  const [insights, setInsights] = useState<SellerInsights | null>(null);
  const [allProducts, setAllProducts] = useState<AdminProduct[]>([]);
  const [selectedProductId, setSelectedProductId] = useState("");
  const [assigning, setAssigning] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Account creation form
  const [accFullName, setAccFullName] = useState("");
  const [accEmail, setAccEmail] = useState("");
  const [accPassword, setAccPassword] = useState("");
  const [accCanEdit, setAccCanEdit] = useState(false);
  const [creatingAccount, setCreatingAccount] = useState(false);
  const [updatingPerm, setUpdatingPerm] = useState(false);
  const [editingLocation, setEditingLocation] = useState(false);
  const [draftLocation, setDraftLocation] = useState<SellerLocation | null>(
    null
  );
  const [savingLocation, setSavingLocation] = useState(false);

  const loadSellerData = useCallback(async () => {
    if (!accessToken || !isAdmin) return;
    setLoading(true);
    setError("");
    try {
      const [data, prodsRes] = await Promise.all([
        adminSellersApi.getInsights(accessToken, id),
        adminProductsApi
          .list(accessToken, { page: 1, limit: 100 })
          .catch(() => null),
      ]);
      setInsights(data);
      if (prodsRes) {
        setAllProducts(prodsRes.items);
      }
      setAccFullName((prev) => prev || data.seller.contactName || "");
      setAccEmail((prev) => prev || data.seller.email || "");
      setDraftLocation(data.seller.location ?? null);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Failed to load seller insights."
      );
    } finally {
      setLoading(false);
    }
  }, [accessToken, isAdmin, id]);

  useEffect(() => {
    if (!hydrated) return;
    if (!accessToken || !isAdmin) {
      router.replace("/admin/login");
      return;
    }
    loadSellerData();
  }, [hydrated, accessToken, isAdmin, router, loadSellerData]);

  const seller: ApiSeller | undefined = insights?.seller;
  const linkedProducts = useMemo(
    () => insights?.products ?? [],
    [insights?.products]
  );

  const assignableProducts = useMemo(() => {
    const linkedIds = new Set(linkedProducts.map((p) => p._id));
    return allProducts.filter((p) => !linkedIds.has(p._id));
  }, [allProducts, linkedProducts]);

  useEffect(() => {
    if (
      assignableProducts.length > 0 &&
      !assignableProducts.some((p) => p._id === selectedProductId)
    ) {
      setSelectedProductId(assignableProducts[0]._id);
    } else if (assignableProducts.length === 0) {
      setSelectedProductId("");
    }
  }, [assignableProducts, selectedProductId]);

  if (!hydrated || !accessToken || !isAdmin) return null;

  const rawAccount =
    insights?.account ??
    insights?.user ??
    seller?.account ??
    seller?.user ??
    null;
  const linkedAccount =
    rawAccount && typeof rawAccount === "object" ? rawAccount : null;
  const hasAccount = Boolean(rawAccount);
  const canEditProducts = Boolean(
    insights?.canEditProducts ??
      linkedAccount?.canEditProducts ??
      seller?.canEditProducts
  );

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accEmail.trim() || accPassword.length < 8) {
      showToast("Provide a valid email and password (min 8 chars)", "error");
      return;
    }
    setCreatingAccount(true);
    try {
      const updatedSeller = await adminSellersApi.createAccount(accessToken, id, {
        email: accEmail.trim(),
        password: accPassword,
        ...(accFullName.trim() ? { fullName: accFullName.trim() } : {}),
        canEditProducts: accCanEdit,
      });
      const nextAccount =
        updatedSeller.account && typeof updatedSeller.account === "object"
          ? updatedSeller.account
          : null;
      setInsights((prev) =>
        prev
          ? {
              ...prev,
              seller: updatedSeller,
              account: nextAccount ?? prev.account,
              canEditProducts: updatedSeller.canEditProducts ?? accCanEdit,
            }
          : prev
      );
      setAccPassword("");
      showToast("Dedicated seller account created");
    } catch (err) {
      showToast(
        err instanceof ApiError
          ? err.message
          : "Could not create seller account",
        "error"
      );
    } finally {
      setCreatingAccount(false);
    }
  };

  const handleTogglePermission = async (next: boolean) => {
    setUpdatingPerm(true);
    try {
      const updatedSeller = await adminSellersApi.updatePermissions(
        accessToken,
        id,
        { canEditProducts: next }
      );
      setInsights((prev) =>
        prev
          ? {
              ...prev,
              seller: updatedSeller,
              canEditProducts: updatedSeller.canEditProducts ?? next,
            }
          : prev
      );
      showToast(
        next
          ? "Granted permission to edit/update products"
          : "Revoked product editing permission"
      );
    } catch (err) {
      showToast(
        err instanceof ApiError
          ? err.message
          : "Failed to update seller permissions",
        "error"
      );
    } finally {
      setUpdatingPerm(false);
    }
  };

  const handleSaveLocation = async () => {
    if (!accessToken || !seller || !draftLocation) return;
    setSavingLocation(true);
    try {
      await adminSellersApi.update(accessToken, seller._id, {
        location: draftLocation,
        ...(draftLocation.city && draftLocation.country
          ? {
              address: {
                street:
                  draftLocation.area ||
                  draftLocation.formattedAddress ||
                  draftLocation.city,
                city: draftLocation.city,
                ...(draftLocation.state ? { state: draftLocation.state } : {}),
                postalCode: seller.address?.postalCode || "0000",
                country: draftLocation.country,
              },
            }
          : {}),
      });
      await loadSellerData();
      setEditingLocation(false);
      showToast("Seller location updated");
    } catch (err) {
      showToast(
        err instanceof ApiError
          ? err.message
          : "Failed to update seller location",
        "error"
      );
    } finally {
      setSavingLocation(false);
    }
  };

  const handleAssignProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProductId) return;
    setAssigning(true);
    try {
      const res = await adminSellersApi.assignProducts(accessToken, id, {
        productIds: [selectedProductId],
      });
      setInsights((prev) =>
        prev
          ? {
              ...prev,
              productCount: res.productCount,
              activeProductCount: res.products.filter((p) => p.isActive).length,
              products: res.products,
            }
          : prev
      );
      showToast("Product assigned to seller");
    } catch (err) {
      showToast(
        err instanceof ApiError
          ? err.message
          : "Failed to assign product to seller",
        "error"
      );
    } finally {
      setAssigning(false);
    }
  };

  const handleUnassignProduct = async (productId: string, name: string) => {
    try {
      await adminSellersApi.unassignProduct(accessToken, id, productId);
      setInsights((prev) => {
        if (!prev) return prev;
        const remaining = (prev.products ?? []).filter(
          (p) => p._id !== productId
        );
        return {
          ...prev,
          productCount: remaining.length,
          activeProductCount: remaining.filter((p) => p.isActive).length,
          products: remaining,
        };
      });
      showToast(`Unassigned "${name}" from seller`);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Failed to unassign product",
        "error"
      );
    }
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-5 lg:px-6">
      <Breadcrumb
        items={[
          { label: "Sellers", href: "/admin/sellers" },
          { label: seller?.companyName || "Seller Profile" },
        ]}
      />

      {loading ? (
        <div className="h-64 rounded-[12px] border border-line-300 bg-surface animate-skeleton" />
      ) : error || !insights || !seller ? (
        <div className="rounded-[12px] border border-brick-600 bg-surface p-6">
          <p className="text-[15px] font-semibold text-brick-600">
            {error || "Seller not found."}
          </p>
          <Link
            href="/admin/sellers"
            className="mt-3 inline-block text-[14px] font-semibold text-green-600 hover:underline"
          >
            ← Back to Sellers
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {/* Seller Profile Header */}
          <section className="flex flex-wrap items-start justify-between gap-4 rounded-[12px] border border-line-300 bg-surface p-5 sm:p-6">
            <div className="flex items-start gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[10px] border border-green-600 bg-porcelain-100 text-green-600">
                <Store className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-[24px] leading-tight text-ink-900 sm:text-[30px]">
                    {seller.companyName}
                  </h1>
                  <span
                    className={[
                      "rounded-[6px] border px-2 py-0.5 text-[12px] font-semibold",
                      seller.isActive
                        ? "border-green-600 bg-surface text-green-600"
                        : "border-brick-600 bg-surface text-brick-600",
                    ].join(" ")}
                  >
                    {seller.isActive ? "Active" : "Inactive"}
                  </span>
                </div>
                <p className="mt-1 text-[14px] text-slate-600">
                  Contact: <strong className="text-ink-900">{seller.contactName}</strong> ·{" "}
                  {seller.phone}
                  {seller.email ? ` · ${seller.email}` : ""}
                  {seller.taxId ? ` · Tax ID: ${seller.taxId}` : ""}
                </p>
                {seller.notes ? (
                  <p className="mt-1 text-[13px] text-slate-600">
                    Notes: {seller.notes}
                  </p>
                ) : null}
                <div className="mt-2 flex flex-wrap items-center gap-2 text-[13px]">
                  <span className="inline-flex items-center gap-1 font-semibold text-ink-900">
                    <MapPin className="h-4 w-4 text-green-600" aria-hidden="true" />
                    {seller.location
                      ? formatSellerLocationText(seller.location)
                      : "Location not set"}
                  </span>
                  {seller.location ? (
                    <a
                      href={buildGoogleMapsUrl(
                        seller.location.latitude,
                        seller.location.longitude
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-green-600 hover:underline"
                    >
                      <span>View on Google Maps</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => {
                      setDraftLocation(seller.location ?? null);
                      setEditingLocation((v) => !v);
                    }}
                    className="rounded-[6px] border border-line-300 bg-porcelain-100 px-2.5 py-0.5 text-[12px] font-semibold text-ink-900 hover:border-green-600 cursor-pointer"
                  >
                    {editingLocation
                      ? "Close map editor"
                      : seller.location
                        ? "Change location"
                        : "Set location on map"}
                  </button>
                </div>
              </div>
            </div>

            <Link
              href="/admin/sellers"
              className="inline-flex min-h-[42px] items-center rounded-[8px] border border-line-300 bg-porcelain-100 px-4 text-[14px] font-semibold text-ink-900 hover:border-green-600"
            >
              ← All Sellers
            </Link>
          </section>

          {editingLocation ? (
            <section className="rounded-[12px] border border-line-300 bg-surface p-5">
              <OsmLocationPicker
                value={draftLocation}
                onChange={setDraftLocation}
              />
              <div className="mt-3 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setEditingLocation(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={!draftLocation}
                  isLoading={savingLocation}
                  onClick={handleSaveLocation}
                >
                  Save Seller Location
                </Button>
              </div>
            </section>
          ) : null}

          {/* Seller Insights Summary */}
          <section aria-label="Seller insights">
            <h2 className="mb-3 text-[18px] text-ink-900">Seller Insights</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-[12px] border border-line-300 bg-surface p-4">
                <p className="text-[12px] text-slate-600">Total products</p>
                <p className="font-price mt-1 text-[26px] text-ink-900">
                  {insights.productCount}
                </p>
                {typeof insights.activeProductCount === "number" ? (
                  <p className="mt-0.5 text-[12px] text-green-600">
                    {insights.activeProductCount} active
                  </p>
                ) : null}
              </div>

              <div className="rounded-[12px] border border-line-300 bg-surface p-4">
                <p className="text-[12px] text-slate-600">Total orders</p>
                <p className="font-price mt-1 text-[26px] text-ink-900">
                  {insights.totalOrders}
                </p>
              </div>

              <div className="rounded-[12px] border border-line-300 bg-surface p-4">
                <p className="text-[12px] text-slate-600">Units ordered</p>
                <p className="font-price mt-1 text-[26px] text-ink-900">
                  {insights.totalUnitsSold ?? 0}
                </p>
              </div>

              <div className="rounded-[12px] border border-line-300 bg-surface p-4">
                <p className="text-[12px] text-slate-600">Order volume</p>
                <p className="font-price mt-1 text-[24px] text-green-600">
                  {formatTk(insights.totalRevenue ?? 0)}
                </p>
              </div>
            </div>
          </section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Dedicated Seller Account & Permissions */}
            <section className="h-fit rounded-[12px] border border-line-300 bg-surface p-5 sm:p-6 lg:col-span-5">
              <div className="flex items-center gap-2 border-b border-line-300 pb-3">
                <KeyRound className="h-4 w-4 text-green-600" aria-hidden="true" />
                <h2 className="text-[18px] text-ink-900">
                  Dedicated Seller Account &amp; Permissions
                </h2>
              </div>

              {hasAccount ? (
                <div className="mt-4 flex flex-col gap-4">
                  <div className="rounded-[8px] border border-green-600 bg-porcelain-100 p-4 text-[14px]">
                    <p className="font-semibold text-green-600">
                      Seller login account is active
                    </p>
                    {linkedAccount ? (
                      <div className="mt-2 space-y-1 text-ink-900">
                        <p>
                          Name: <strong>{linkedAccount.fullName}</strong>
                        </p>
                        <p>
                          Login Email: <strong>{linkedAccount.email}</strong>
                        </p>
                        <p>
                          Role: <strong className="uppercase">{linkedAccount.role}</strong>
                        </p>
                      </div>
                    ) : null}
                    <p className="mt-2 text-[12px] text-slate-600">
                      Seller signs in at <code>/seller/login</code> or{" "}
                      <code>/account/login</code>.
                    </p>
                  </div>

                  <div className="rounded-[8px] border border-line-300 bg-surface p-4">
                    <p className="flex items-center gap-1.5 text-[14px] font-semibold text-ink-900">
                      <ShieldCheck
                        className="h-4 w-4 text-green-600"
                        aria-hidden="true"
                      />
                      Product Editing Permission
                    </p>
                    <p className="mt-1 text-[13px] text-slate-600">
                      Allow this seller account to edit and update assigned product
                      details from their Seller Portal.
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      <Button
                        variant={canEditProducts ? "danger-outline" : "primary"}
                        size="sm"
                        isLoading={updatingPerm}
                        onClick={() => handleTogglePermission(!canEditProducts)}
                      >
                        {canEditProducts
                          ? "Revoke Edit Permission"
                          : "Grant Edit Permission"}
                      </Button>
                      <span className="text-[13px] font-semibold text-ink-900">
                        Current: {canEditProducts ? "Allowed" : "View Only"}
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={handleCreateAccount}
                  className="mt-4 flex flex-col gap-3.5"
                >
                  <p className="text-[13px] text-slate-600">
                    Create login credentials for this seller so they can sign in
                    to view their assigned products/orders and optionally update
                    product details.
                  </p>

                  <Input
                    id="seller-acc-name"
                    label="Account full name"
                    required
                    value={accFullName}
                    onChange={(e) => setAccFullName(e.target.value)}
                  />

                  <Input
                    id="seller-acc-email"
                    label="Login email"
                    type="email"
                    required
                    placeholder="seller@company.com"
                    value={accEmail}
                    onChange={(e) => setAccEmail(e.target.value)}
                  />

                  <Input
                    id="seller-acc-password"
                    label="Initial password (min 8 chars)"
                    type="password"
                    required
                    value={accPassword}
                    onChange={(e) => setAccPassword(e.target.value)}
                  />

                  <label className="flex min-h-[40px] cursor-pointer items-center gap-2 rounded-[8px] border border-line-300 bg-porcelain-100 px-3 py-2 text-[13px] font-semibold text-ink-900">
                    <input
                      type="checkbox"
                      checked={accCanEdit}
                      onChange={(e) => setAccCanEdit(e.target.checked)}
                      className="h-4 w-4 accent-green-600"
                    />
                    Grant permission to edit/update product details
                  </label>

                  <Button
                    type="submit"
                    variant="primary"
                    fullWidth
                    isLoading={creatingAccount}
                  >
                    <UserPlus className="h-4 w-4" aria-hidden="true" />
                    Create Seller Account
                  </Button>
                </form>
              )}
            </section>

            {/* Seller Products & Assignment + Orders Breakdown */}
            <div className="flex flex-col gap-6 lg:col-span-7">
              <section className="rounded-[12px] border border-line-300 bg-surface p-5 sm:p-6">
                <div className="flex items-center justify-between border-b border-line-300 pb-3">
                  <div className="flex items-center gap-2">
                    <Package className="h-4 w-4 text-green-600" aria-hidden="true" />
                    <h2 className="text-[18px] text-ink-900">
                      Assigned Products ({linkedProducts.length})
                    </h2>
                  </div>
                  <Link
                    href="/admin/products/new"
                    className="text-[13px] font-semibold text-green-600 hover:underline"
                  >
                    + New product
                  </Link>
                </div>

                {/* Assign Existing Product Form */}
                {assignableProducts.length > 0 ? (
                  <form
                    onSubmit={handleAssignProduct}
                    className="mt-4 flex flex-col gap-2.5 rounded-[8px] border border-line-300 bg-porcelain-100 p-3 sm:flex-row sm:items-end"
                  >
                    <div className="flex-1">
                      <Select
                        id="assign-seller-product"
                        label="Assign existing product to this seller"
                        value={selectedProductId}
                        onChange={(e) => setSelectedProductId(e.target.value)}
                      >
                        {assignableProducts.map((p) => (
                          <option key={p._id} value={p._id}>
                            {p.name} ({p.sku})
                          </option>
                        ))}
                      </Select>
                    </div>
                    <Button
                      type="submit"
                      variant="secondary"
                      size="sm"
                      isLoading={assigning}
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      Assign
                    </Button>
                  </form>
                ) : null}

                {linkedProducts.length === 0 ? (
                  <p className="py-6 text-center text-[14px] text-slate-600">
                    No products assigned to this seller yet.
                  </p>
                ) : (
                  <ul className="mt-4 divide-y divide-line-300 text-[14px]">
                    {linkedProducts.map((prod) => (
                      <li
                        key={prod._id}
                        className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0"
                      >
                        <div className="min-w-0 flex-1">
                          <Link
                            href={`/admin/products/${prod._id}`}
                            className="font-semibold text-ink-900 hover:text-green-600 hover:underline"
                          >
                            {prod.name}
                          </Link>
                          <p className="text-[12px] text-slate-600">
                            SKU: {prod.sku} · Stock: {prod.stockQuantity} · MOQ:{" "}
                            {prod.moq} · Orders: {prod.orderCount ?? 0} · Qty
                            ordered: {prod.unitsOrdered ?? 0}
                          </p>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <span className="font-price text-[15px] text-ink-900">
                            {formatTk(prod.basePrice)}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleUnassignProduct(prod._id, prod.name)
                            }
                            aria-label={`Unassign ${prod.name}`}
                            title="Unassign product from seller"
                            className="flex h-[36px] w-[36px] items-center justify-center rounded-[8px] border border-line-300 text-slate-600 hover:border-brick-600 hover:text-brick-600 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="rounded-[12px] border border-line-300 bg-surface p-5 sm:p-6">
                <div className="flex items-center gap-2 border-b border-line-300 pb-3">
                  <ShoppingBag className="h-4 w-4 text-green-600" aria-hidden="true" />
                  <h2 className="text-[18px] text-ink-900">
                    Recent Orders ({insights.recentOrders?.length ?? insights.totalOrders})
                  </h2>
                </div>

                {!insights.recentOrders || insights.recentOrders.length === 0 ? (
                  <p className="py-6 text-center text-[14px] text-slate-600">
                    No orders recorded for this seller yet.
                  </p>
                ) : (
                  <ul className="mt-3 divide-y divide-line-300 text-[14px]">
                    {insights.recentOrders.map((order) => {
                      const buyerCompany =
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
                              <p className="font-price text-[15px] text-ink-900">
                                {order.orderNumber}
                              </p>
                              {order.isExpress ? <ExpressBadge /> : null}
                            </div>
                            <p className="text-[12px] text-slate-600">
                              {formatShortDate(order.createdAt)} · {buyerCompany}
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
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
