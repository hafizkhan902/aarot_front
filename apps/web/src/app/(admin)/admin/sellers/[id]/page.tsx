"use client";

import React, { use, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  ExternalLink,
  KeyRound,
  Mail,
  MapPin,
  Package,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  User,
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
  ApiOrderStatus,
  ApiSeller,
  SellerInsights,
  SellerLocation,
} from "@/lib/api-types";
import { useMounted } from "@/lib/useMounted";
import { formatShortDate, formatTk } from "@/lib/format";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { Button } from "@/components/ui/Button";
import { Drawer } from "@/components/ui/Drawer";
import { Input, Select, Textarea } from "@/components/ui/Input";
import { ExpressBadge, OrderStatusBadge } from "@/components/ui/Badge";
import {
  OsmLocationPicker,
  buildGoogleMapsUrl,
  formatSellerLocationText,
} from "@/components/ui/OsmLocationPicker";

type SellerTab = "products" | "orders" | "account";

function getCompanyInitials(name?: string): string {
  if (!name) return "SP";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "SP";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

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
  const [activeTab, setActiveTab] = useState<SellerTab>("products");

  // Search / filters inside tabs
  const [productSearch, setProductSearch] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState<
    "all" | ApiOrderStatus
  >("all");

  // Account creation form
  const [accFullName, setAccFullName] = useState("");
  const [accEmail, setAccEmail] = useState("");
  const [accPassword, setAccPassword] = useState("");
  const [accCanEdit, setAccCanEdit] = useState(false);
  const [creatingAccount, setCreatingAccount] = useState(false);
  const [updatingPerm, setUpdatingPerm] = useState(false);

  // Map Drawer
  const [locationDrawerOpen, setLocationDrawerOpen] = useState(false);
  const [draftLocation, setDraftLocation] = useState<SellerLocation | null>(
    null
  );
  const [savingLocation, setSavingLocation] = useState(false);

  // Edit Seller Profile Drawer
  const [profileDrawerOpen, setProfileDrawerOpen] = useState(false);
  const [editCompanyName, setEditCompanyName] = useState("");
  const [editContactName, setEditContactName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editTaxId, setEditTaxId] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [editIsActive, setEditIsActive] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);

  const refreshSellerData = useCallback(async () => {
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
      router.replace("/account/login");
      return;
    }

    let cancelled = false;
    Promise.all([
      adminSellersApi.getInsights(accessToken, id),
      adminProductsApi
        .list(accessToken, { page: 1, limit: 100 })
        .catch(() => null),
    ])
      .then(([data, prodsRes]) => {
        if (cancelled) return;
        setInsights(data);
        if (prodsRes) {
          setAllProducts(prodsRes.items);
        }
        setAccFullName((prev) => prev || data.seller.contactName || "");
        setAccEmail((prev) => prev || data.seller.email || "");
        setDraftLocation(data.seller.location ?? null);
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof ApiError
            ? err.message
            : "Failed to load seller insights."
        );
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [hydrated, accessToken, isAdmin, id, router]);

  const seller: ApiSeller | undefined = insights?.seller;
  const linkedProducts = useMemo(
    () => insights?.products ?? [],
    [insights?.products]
  );

  const filteredLinkedProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return linkedProducts;
    return linkedProducts.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q)
    );
  }, [linkedProducts, productSearch]);

  const recentOrders = useMemo(
    () => insights?.recentOrders ?? [],
    [insights?.recentOrders]
  );

  const filteredOrders = useMemo(() => {
    if (orderStatusFilter === "all") return recentOrders;
    return recentOrders.filter((o) => o.status === orderStatusFilter);
  }, [recentOrders, orderStatusFilter]);

  const assignableProducts = useMemo(() => {
    const linkedIds = new Set(linkedProducts.map((p) => p._id));
    return allProducts.filter((p) => !linkedIds.has(p._id));
  }, [allProducts, linkedProducts]);

  const effectiveSelectedProductId = useMemo(() => {
    if (
      selectedProductId &&
      assignableProducts.some((p) => p._id === selectedProductId)
    ) {
      return selectedProductId;
    }
    return assignableProducts[0]?._id ?? "";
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

  const openProfileDrawer = () => {
    if (!seller) return;
    setEditCompanyName(seller.companyName);
    setEditContactName(seller.contactName);
    setEditPhone(seller.phone);
    setEditEmail(seller.email ?? "");
    setEditTaxId(seller.taxId ?? "");
    setEditNotes(seller.notes ?? "");
    setEditIsActive(seller.isActive);
    setProfileDrawerOpen(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!seller || !editCompanyName.trim() || !editContactName.trim() || !editPhone.trim()) {
      return;
    }
    setSavingProfile(true);
    try {
      await adminSellersApi.update(accessToken, seller._id, {
        companyName: editCompanyName.trim(),
        contactName: editContactName.trim(),
        phone: editPhone.trim(),
        email: editEmail.trim() || undefined,
        taxId: editTaxId.trim() || undefined,
        notes: editNotes.trim() || undefined,
        isActive: editIsActive,
      });
      await refreshSellerData();
      setProfileDrawerOpen(false);
      showToast("Seller profile updated");
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Failed to update seller profile",
        "error"
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handleToggleSellerStatus = async () => {
    if (!seller) return;
    try {
      await adminSellersApi.update(accessToken, seller._id, {
        isActive: !seller.isActive,
      });
      await refreshSellerData();
      showToast(
        !seller.isActive ? "Seller activated" : "Seller marked inactive"
      );
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Failed to update status",
        "error"
      );
    }
  };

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
      await refreshSellerData();
      setLocationDrawerOpen(false);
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
    if (!effectiveSelectedProductId) return;
    setAssigning(true);
    try {
      const res = await adminSellersApi.assignProducts(accessToken, id, {
        productIds: [effectiveSelectedProductId],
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
          { label: "Sellers & Suppliers", href: "/admin/sellers" },
          { label: seller?.companyName || "Seller Profile" },
        ]}
      />

      {loading ? (
        <div className="mt-2 h-64 animate-skeleton rounded-[12px] border border-line-300 bg-surface" />
      ) : error || !insights || !seller ? (
        <div className="mt-2 rounded-[12px] border border-brick-600 bg-surface p-6">
          <p className="text-[15px] font-semibold text-brick-600">
            {error || "Seller not found."}
          </p>
          <Link
            href="/admin/sellers"
            className="mt-3 inline-flex items-center gap-1.5 text-[14px] font-semibold text-green-600 hover:underline"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Sellers &amp; Suppliers
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {/* Decorated Seller Profile Hero Card */}
          <section className="overflow-hidden rounded-[12px] border border-line-300 bg-surface">
            <div className="flex flex-wrap items-start justify-between gap-4 p-5 sm:p-6">
              <div className="flex items-start gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[12px] border border-green-600/20 bg-green-600/10 font-display text-[20px] font-extrabold text-green-600">
                  {getCompanyInitials(seller.companyName)}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-[24px] leading-tight text-ink-900 sm:text-[30px]">
                      {seller.companyName}
                    </h1>
                    <button
                      type="button"
                      onClick={handleToggleSellerStatus}
                      title="Toggle supplier active status"
                      className={[
                        "cursor-pointer rounded-[6px] border px-2.5 py-0.5 text-[12px] font-semibold transition-colors",
                        seller.isActive
                          ? "border-green-600/30 bg-green-600/10 text-green-600 hover:bg-green-600 hover:text-white"
                          : "border-brick-600/30 bg-brick-600/10 text-brick-600 hover:bg-brick-600 hover:text-white",
                      ].join(" ")}
                    >
                      {seller.isActive ? "Active Supplier" : "Inactive"}
                    </button>
                    {hasAccount ? (
                      <span className="inline-flex items-center gap-1 rounded-[6px] border border-green-600/30 bg-porcelain-100 px-2 py-0.5 text-[11px] font-semibold text-green-600">
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        Portal Linked
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-[13px] text-slate-600">
                    Supplier ID: <code>{seller._id}</code>
                    {seller.taxId ? ` · Tax / Trade ID: ${seller.taxId}` : ""}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={refreshSellerData}
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Refresh
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={openProfileDrawer}
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  Edit Info
                </Button>
                <Link
                  href="/admin/sellers"
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[8px] border border-line-300 bg-porcelain-100 px-3 text-[13px] font-semibold text-ink-900 hover:border-green-600"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  All Sellers
                </Link>
              </div>
            </div>

            {/* Aligned 4-Column Supplier Contact & Warehouse Strip */}
            <div className="grid grid-cols-1 gap-3 border-t border-line-300 bg-porcelain-100 px-5 py-4 sm:grid-cols-2 lg:grid-cols-4 sm:px-6">
              <div className="flex items-start gap-2.5">
                <User
                  className="mt-0.5 h-4 w-4 shrink-0 text-green-600"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                    Contact Person
                  </p>
                  <p className="truncate text-[14px] font-semibold text-ink-900">
                    {seller.contactName}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Phone
                  className="mt-0.5 h-4 w-4 shrink-0 text-green-600"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                    Phone
                  </p>
                  <p className="truncate text-[14px] font-semibold text-ink-900">
                    {seller.phone}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Mail
                  className="mt-0.5 h-4 w-4 shrink-0 text-green-600"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                    Email
                  </p>
                  <p className="truncate text-[14px] font-semibold text-ink-900">
                    {seller.email || "Not provided"}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <MapPin
                  className="mt-0.5 h-4 w-4 shrink-0 text-green-600"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                    Warehouse Location
                  </p>
                  <p className="truncate text-[13px] font-semibold text-ink-900">
                    {seller.location
                      ? formatSellerLocationText(seller.location)
                      : "Location not pinned"}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[12px]">
                    <button
                      type="button"
                      onClick={() => {
                        setDraftLocation(seller.location ?? null);
                        setLocationDrawerOpen(true);
                      }}
                      className="font-semibold text-green-600 hover:underline cursor-pointer"
                    >
                      {seller.location ? "Edit pin" : "+ Pin on map"}
                    </button>
                    {seller.location ? (
                      <a
                        href={buildGoogleMapsUrl(
                          seller.location.latitude,
                          seller.location.longitude
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-0.5 font-semibold text-slate-600 hover:text-green-600"
                      >
                        Maps
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>

            {seller.notes ? (
              <div className="border-t border-line-300 bg-surface px-5 py-2.5 text-[13px] text-slate-600 sm:px-6">
                <strong className="text-ink-900">Internal Notes:</strong>{" "}
                {seller.notes}
              </div>
            ) : null}
          </section>

          {/* 4-Card Seller Insights Strip */}
          <section aria-label="Seller insights">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="flex items-center gap-3.5 rounded-[12px] border border-line-300 bg-surface p-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-green-600/20 bg-green-600/10 text-green-600">
                  <Package className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-[12px] font-semibold text-slate-600">
                    Assigned Products
                  </p>
                  <div className="flex items-baseline gap-2">
                    <p className="font-price text-[24px] text-ink-900">
                      {insights.productCount}
                    </p>
                    {typeof insights.activeProductCount === "number" ? (
                      <span className="text-[12px] font-semibold text-green-600">
                        {insights.activeProductCount} live
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3.5 rounded-[12px] border border-line-300 bg-surface p-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-line-300 bg-porcelain-100 text-ink-900">
                  <ShoppingBag className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-[12px] font-semibold text-slate-600">
                    Total Orders
                  </p>
                  <p className="font-price text-[24px] text-ink-900">
                    {insights.totalOrders}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3.5 rounded-[12px] border border-line-300 bg-surface p-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-line-300 bg-porcelain-100 text-ink-900">
                  <BarChart3 className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-[12px] font-semibold text-slate-600">
                    Units Ordered
                  </p>
                  <p className="font-price text-[24px] text-ink-900">
                    {insights.totalUnitsSold ?? 0}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3.5 rounded-[12px] border border-line-300 bg-surface p-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-green-600/20 bg-green-600/10 text-green-600">
                  <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-[12px] font-semibold text-slate-600">
                    Order Volume
                  </p>
                  <p className="font-price text-[22px] text-green-600 sm:text-[24px]">
                    {formatTk(insights.totalRevenue ?? 0)}
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Interactive Workspace Tabs */}
          <div
            role="tablist"
            aria-label="Seller workspace sections"
            className="flex flex-wrap gap-2 border-b border-line-300 pb-3"
          >
            {(
              [
                {
                  id: "products",
                  label: `Assigned Products (${linkedProducts.length})`,
                  icon: Package,
                },
                {
                  id: "orders",
                  label: `Orders History (${recentOrders.length})`,
                  icon: ShoppingBag,
                },
                {
                  id: "account",
                  label: "Portal Account & Permissions",
                  icon: KeyRound,
                },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(t.id)}
                  className={[
                    "inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-[8px] border px-4 text-[13px] font-semibold transition-colors duration-150",
                    active
                      ? "border-green-600 bg-green-600 text-white"
                      : "border-line-300 bg-surface text-ink-900 hover:border-green-600 hover:text-green-600",
                  ].join(" ")}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {/* TAB 1: ASSIGNED PRODUCTS */}
          {activeTab === "products" ? (
            <section className="rounded-[12px] border border-line-300 bg-surface p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-300 pb-4">
                <div>
                  <h2 className="text-[18px] text-ink-900">
                    Assigned Wholesale Products
                  </h2>
                  <p className="text-[13px] text-slate-600">
                    Assign existing catalog items or create a new SKU directly
                    for this supplier.
                  </p>
                </div>
                <Link
                  href="/admin/products/new"
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[8px] bg-marigold-400 px-3.5 text-[13px] font-semibold text-ink-900 hover:brightness-95"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  New Product
                </Link>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-12">
                {assignableProducts.length > 0 ? (
                  <form
                    onSubmit={handleAssignProduct}
                    className="flex flex-col gap-2.5 rounded-[10px] border border-line-300 bg-porcelain-100 p-3 sm:flex-row sm:items-end lg:col-span-7"
                  >
                    <div className="flex-1">
                      <Select
                        id="assign-seller-product"
                        label="Quick-assign existing product"
                        value={effectiveSelectedProductId}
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

                <div
                  className={
                    assignableProducts.length > 0
                      ? "flex items-end lg:col-span-5"
                      : "lg:col-span-12"
                  }
                >
                  <div className="relative w-full">
                    <Search
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-600"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      placeholder="Filter assigned products by name or SKU..."
                      value={productSearch}
                      onChange={(e) => setProductSearch(e.target.value)}
                      className="min-h-[42px] w-full rounded-[8px] border border-line-300 bg-porcelain-100 pl-9 pr-3 text-[13px] text-ink-900 focus:border-green-600 focus:bg-surface focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {filteredLinkedProducts.length === 0 ? (
                <div className="mt-4 rounded-[10px] border border-line-300 bg-porcelain-100 p-8 text-center text-[14px] text-slate-600">
                  {linkedProducts.length === 0
                    ? "No products assigned to this seller yet."
                    : "No assigned products match your search."}
                </div>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full border-collapse text-left text-[13px]">
                    <thead>
                      <tr className="border-b border-line-300 text-[12px] text-slate-600">
                        <th className="py-2.5 pr-3">Product / SKU</th>
                        <th className="px-3 py-2.5">Wholesale Price</th>
                        <th className="px-3 py-2.5">Stock / MOQ</th>
                        <th className="px-3 py-2.5">Orders</th>
                        <th className="px-3 py-2.5">Units Sold</th>
                        <th className="py-2.5 pl-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line-300">
                      {filteredLinkedProducts.map((prod) => (
                        <tr key={prod._id} className="hover:bg-porcelain-100/50">
                          <td className="py-3 pr-3">
                            <Link
                              href={`/admin/products/${prod._id}`}
                              className="font-semibold text-ink-900 hover:text-green-600 hover:underline"
                            >
                              {prod.name}
                            </Link>
                            <p className="text-[11px] text-slate-600">
                              SKU: <code>{prod.sku}</code> ·{" "}
                              {prod.isActive ? (
                                <span className="font-semibold text-green-600">
                                  Active
                                </span>
                              ) : (
                                <span className="text-slate-600">Hidden</span>
                              )}
                            </p>
                          </td>
                          <td className="px-3 py-3 font-price text-[14px] text-ink-900">
                            {formatTk(prod.basePrice)}
                          </td>
                          <td className="px-3 py-3 text-slate-600">
                            Stock:{" "}
                            <strong className="text-ink-900">
                              {prod.stockQuantity}
                            </strong>{" "}
                            · MOQ: {prod.moq}
                          </td>
                          <td className="px-3 py-3 font-price text-ink-900">
                            {prod.orderCount ?? 0}
                          </td>
                          <td className="px-3 py-3 font-price text-green-600">
                            {prod.unitsOrdered ?? 0}
                          </td>
                          <td className="py-3 pl-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <Link
                                href={`/admin/products/${prod._id}`}
                                className="inline-flex min-h-[34px] items-center rounded-[8px] border border-line-300 bg-surface px-2.5 text-[12px] font-semibold text-ink-900 hover:border-green-600 hover:text-green-600"
                              >
                                Edit
                              </Link>
                              <button
                                type="button"
                                onClick={() =>
                                  handleUnassignProduct(prod._id, prod.name)
                                }
                                aria-label={`Unassign ${prod.name}`}
                                title="Unassign product"
                                className="flex h-[34px] w-[34px] items-center justify-center rounded-[8px] border border-line-300 text-slate-600 hover:border-brick-600 hover:text-brick-600 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          ) : null}

          {/* TAB 2: ORDERS HISTORY */}
          {activeTab === "orders" ? (
            <section className="rounded-[12px] border border-line-300 bg-surface p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-300 pb-4">
                <div>
                  <h2 className="text-[18px] text-ink-900">
                    Seller Orders History
                  </h2>
                  <p className="text-[13px] text-slate-600">
                    Orders containing items supplied by {seller.companyName}.
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      "all",
                      "pending",
                      "confirmed",
                      "processing",
                      "shipped",
                      "delivered",
                      "cancelled",
                    ] as const
                  ).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setOrderStatusFilter(st)}
                      className={[
                        "min-h-[32px] cursor-pointer rounded-[6px] border px-2.5 text-[12px] font-semibold capitalize transition-colors",
                        orderStatusFilter === st
                          ? "border-green-600 bg-green-600 text-white"
                          : "border-line-300 bg-porcelain-100 text-ink-900 hover:border-green-600",
                      ].join(" ")}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              {filteredOrders.length === 0 ? (
                <div className="mt-4 rounded-[10px] border border-line-300 bg-porcelain-100 p-8 text-center text-[14px] text-slate-600">
                  {recentOrders.length === 0
                    ? "No orders recorded for this seller yet."
                    : `No orders with status "${orderStatusFilter}".`}
                </div>
              ) : (
                <ul className="mt-4 divide-y divide-line-300 text-[14px]">
                  {filteredOrders.map((order) => {
                    const buyerCompany =
                      order.buyer && typeof order.buyer === "object"
                        ? order.buyer.companyName
                        : "Wholesale Buyer";
                    return (
                      <li
                        key={order._id}
                        className="flex flex-wrap items-start justify-between gap-3 py-3.5 first:pt-0"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-price text-[15px] text-ink-900">
                              {order.orderNumber}
                            </p>
                            {order.isExpress ? <ExpressBadge /> : null}
                            <OrderStatusBadge status={order.status} />
                          </div>
                          <p className="mt-0.5 text-[12px] text-slate-600">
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
                        <span className="font-price text-[16px] text-ink-900">
                          {formatTk(order.sellerSubtotal ?? order.totalAmount)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          ) : null}

          {/* TAB 3: PORTAL ACCOUNT & PERMISSIONS */}
          {activeTab === "account" ? (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <section className="rounded-[12px] border border-line-300 bg-surface p-5 sm:p-6 lg:col-span-6">
                <div className="flex items-center gap-2 border-b border-line-300 pb-3">
                  <KeyRound
                    className="h-4 w-4 text-green-600"
                    aria-hidden="true"
                  />
                  <h2 className="text-[18px] text-ink-900">
                    Seller Portal Login Credentials
                  </h2>
                </div>

                {hasAccount ? (
                  <div className="mt-4 flex flex-col gap-3 rounded-[10px] border border-green-600/30 bg-porcelain-100 p-4 text-[14px]">
                    <p className="font-semibold text-green-600">
                      Dedicated seller login account is active
                    </p>
                    {linkedAccount ? (
                      <div className="space-y-1 text-ink-900">
                        <p>
                          Name: <strong>{linkedAccount.fullName}</strong>
                        </p>
                        <p>
                          Login Email: <strong>{linkedAccount.email}</strong>
                        </p>
                        <p>
                          Role:{" "}
                          <strong className="uppercase">
                            {linkedAccount.role}
                          </strong>
                        </p>
                      </div>
                    ) : null}
                    <p className="text-[12px] text-slate-600">
                      Seller signs in at <code>/seller/login</code> or{" "}
                      <code>/account/login</code>.
                    </p>
                  </div>
                ) : (
                  <form
                    onSubmit={handleCreateAccount}
                    className="mt-4 flex flex-col gap-3.5"
                  >
                    <p className="text-[13px] text-slate-600">
                      Issue dedicated Seller Portal credentials so{" "}
                      <strong className="text-ink-900">
                        {seller.companyName}
                      </strong>{" "}
                      can sign in, view assigned products &amp; orders, and
                      optionally edit product details.
                    </p>

                    <Input
                      id="seller-acc-name"
                      label="Account Full Name"
                      required
                      value={accFullName}
                      onChange={(e) => setAccFullName(e.target.value)}
                    />

                    <Input
                      id="seller-acc-email"
                      label="Login Email"
                      type="email"
                      required
                      placeholder="seller@company.com"
                      value={accEmail}
                      onChange={(e) => setAccEmail(e.target.value)}
                    />

                    <Input
                      id="seller-acc-password"
                      label="Initial Password (min 8 chars)"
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

              <section className="rounded-[12px] border border-line-300 bg-surface p-5 sm:p-6 lg:col-span-6">
                <div className="flex items-center gap-2 border-b border-line-300 pb-3">
                  <ShieldCheck
                    className="h-4 w-4 text-green-600"
                    aria-hidden="true"
                  />
                  <h2 className="text-[18px] text-ink-900">
                    Catalog Editing Permissions
                  </h2>
                </div>

                <div className="mt-4 rounded-[10px] border border-line-300 bg-porcelain-100 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[14px] font-semibold text-ink-900">
                      Current Access Level
                    </span>
                    <span
                      className={`rounded-[6px] border px-2.5 py-0.5 text-[12px] font-semibold ${
                        canEditProducts
                          ? "border-green-600/30 bg-green-600/10 text-green-600"
                          : "border-line-300 bg-surface text-slate-600"
                      }`}
                    >
                      {canEditProducts ? "Can Edit Products" : "View Only"}
                    </span>
                  </div>
                  <p className="mt-2 text-[13px] text-slate-600">
                    When enabled, this supplier can update stock, descriptions,
                    pricing tiers, and upload photos on their assigned products
                    inside the Seller Portal.
                  </p>

                  {hasAccount ? (
                    <div className="mt-4">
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
                    </div>
                  ) : (
                    <p className="mt-3 text-[12px] font-semibold text-slate-600">
                      Create the seller login account on the left to manage
                      permissions live.
                    </p>
                  )}
                </div>
              </section>
            </div>
          ) : null}
        </div>
      )}

      {/* Smooth Slide-Over Drawer: Edit Supplier Profile */}
      <Drawer
        open={profileDrawerOpen}
        onClose={() => setProfileDrawerOpen(false)}
        title="Edit Seller Profile"
        maxWidthClass="max-w-full sm:max-w-[500px]"
        footer={
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setProfileDrawerOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="seller-profile-edit-form"
              variant="primary"
              isLoading={savingProfile}
            >
              Save Changes
            </Button>
          </div>
        }
      >
        <form
          id="seller-profile-edit-form"
          onSubmit={handleSaveProfile}
          className="flex flex-col gap-3.5"
        >
          <Input
            id="edit-seller-company"
            label="Company Name"
            required
            value={editCompanyName}
            onChange={(e) => setEditCompanyName(e.target.value)}
          />
          <Input
            id="edit-seller-contact"
            label="Contact Person"
            required
            value={editContactName}
            onChange={(e) => setEditContactName(e.target.value)}
          />
          <Input
            id="edit-seller-phone"
            label="Phone"
            required
            value={editPhone}
            onChange={(e) => setEditPhone(e.target.value)}
          />
          <Input
            id="edit-seller-email"
            label="Email (optional)"
            type="email"
            value={editEmail}
            onChange={(e) => setEditEmail(e.target.value)}
          />
          <Input
            id="edit-seller-tax"
            label="Tax / Trade ID (optional)"
            value={editTaxId}
            onChange={(e) => setEditTaxId(e.target.value)}
          />
          <Textarea
            id="edit-seller-notes"
            label="Internal Notes (optional)"
            value={editNotes}
            onChange={(e) => setEditNotes(e.target.value)}
          />
          <label className="flex min-h-[40px] cursor-pointer items-center gap-2 rounded-[8px] border border-line-300 bg-porcelain-100 px-3 text-[13px] font-semibold text-ink-900">
            <input
              type="checkbox"
              checked={editIsActive}
              onChange={(e) => setEditIsActive(e.target.checked)}
              className="h-4 w-4 accent-green-600"
            />
            Active supplier
          </label>
        </form>
      </Drawer>

      {/* Smooth Slide-Over Drawer: Warehouse Map Location Picker */}
      <Drawer
        open={locationDrawerOpen}
        onClose={() => setLocationDrawerOpen(false)}
        title="Pin Seller Warehouse Location"
        maxWidthClass="max-w-full sm:max-w-[560px]"
        footer={
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setLocationDrawerOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={!draftLocation}
              isLoading={savingLocation}
              onClick={handleSaveLocation}
            >
              Save Location
            </Button>
          </div>
        }
      >
        <p className="mb-3 text-[13px] text-slate-600">
          Search by area or click the map to pin this supplier&apos;s dispatch
          coordinates.
        </p>
        <OsmLocationPicker value={draftLocation} onChange={setDraftLocation} />
      </Drawer>
    </div>
  );
}
