"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Building2,
  ExternalLink,
  LayoutGrid,
  List,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Store,
  Trash2,
  User,
  UserCheck,
  UserX,
} from "lucide-react";
import { useAccessToken, useIsAdmin } from "@/stores/authStore";
import { useToastStore } from "@/stores/toastStore";
import { ApiError, adminSellersApi } from "@/lib/api-client";
import type { ApiSeller, CreateSellerDto, SellerLocation } from "@/lib/api-types";
import { useMounted } from "@/lib/useMounted";
import { Button } from "@/components/ui/Button";
import { Drawer } from "@/components/ui/Drawer";
import { Input, Textarea } from "@/components/ui/Input";
import {
  OsmLocationPicker,
  buildGoogleMapsUrl,
  formatSellerLocationText,
} from "@/components/ui/OsmLocationPicker";

type SellerFilter =
  | "all"
  | "active"
  | "inactive"
  | "has_account"
  | "no_account"
  | "can_edit"
  | "needs_location";

type ViewMode = "cards" | "table";

function getCompanyInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "SP";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

export default function AdminSellersPage() {
  const router = useRouter();
  const hydrated = useMounted();
  const accessToken = useAccessToken();
  const isAdmin = useIsAdmin();
  const showToast = useToastStore((s) => s.showToast);

  const [sellers, setSellers] = useState<ApiSeller[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Interactive directory controls
  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState<SellerFilter>("all");
  const [viewMode, setViewMode] = useState<ViewMode>("cards");

  // Slide-over Drawer state (Add / Edit Seller)
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [companyName, setCompanyName] = useState("");
  const [contactName, setContactName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [taxId, setTaxId] = useState("");
  const [notes, setNotes] = useState("");
  const [location, setLocation] = useState<SellerLocation | null>(null);
  const [isActive, setIsActive] = useState(true);

  useEffect(() => {
    if (!hydrated) return;
    if (!accessToken || !isAdmin) {
      router.replace("/account/login");
      return;
    }

    let cancelled = false;
    adminSellersApi
      .list(accessToken, { page: 1, limit: 100 })
      .then((res) => {
        if (cancelled) return;
        setSellers(res.items);
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        showToast(
          err instanceof ApiError ? err.message : "Failed to load sellers",
          "error"
        );
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [hydrated, accessToken, isAdmin, router, showToast]);

  const handleRefresh = async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const res = await adminSellersApi.list(accessToken, {
        page: 1,
        limit: 100,
      });
      setSellers(res.items);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Failed to refresh sellers",
        "error"
      );
    } finally {
      setLoading(false);
    }
  };

  const stats = useMemo(() => {
    let activeCount = 0;
    let portalCount = 0;
    let canEditCount = 0;
    let pinnedCount = 0;

    for (const s of sellers) {
      if (s.isActive) activeCount++;
      const rawAccount = s.account ?? s.user ?? null;
      const accountObj =
        rawAccount && typeof rawAccount === "object" ? rawAccount : null;
      if (rawAccount) portalCount++;
      if (accountObj?.canEditProducts ?? s.canEditProducts) canEditCount++;
      if (s.location) pinnedCount++;
    }

    return {
      total: sellers.length,
      activeCount,
      inactiveCount: sellers.length - activeCount,
      portalCount,
      noAccountCount: sellers.length - portalCount,
      canEditCount,
      pinnedCount,
      needsLocationCount: sellers.length - pinnedCount,
    };
  }, [sellers]);

  const filteredSellers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sellers.filter((s) => {
      const rawAccount = s.account ?? s.user ?? null;
      const accountObj =
        rawAccount && typeof rawAccount === "object" ? rawAccount : null;
      const hasAccount = Boolean(rawAccount);
      const canEdit = Boolean(
        accountObj?.canEditProducts ?? s.canEditProducts
      );

      if (filter === "active" && !s.isActive) return false;
      if (filter === "inactive" && s.isActive) return false;
      if (filter === "has_account" && !hasAccount) return false;
      if (filter === "no_account" && hasAccount) return false;
      if (filter === "can_edit" && !canEdit) return false;
      if (filter === "needs_location" && s.location) return false;

      if (!q) return true;
      const locText = formatSellerLocationText(s.location).toLowerCase();
      return (
        s.companyName.toLowerCase().includes(q) ||
        s.contactName.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q) ||
        (s.email ?? "").toLowerCase().includes(q) ||
        (s.taxId ?? "").toLowerCase().includes(q) ||
        locText.includes(q)
      );
    });
  }, [sellers, filter, searchQuery]);

  if (!hydrated || !accessToken || !isAdmin) return null;

  const resetForm = () => {
    setEditingId(null);
    setCompanyName("");
    setContactName("");
    setPhone("");
    setEmail("");
    setTaxId("");
    setNotes("");
    setLocation(null);
    setIsActive(true);
  };

  const openCreateDrawer = () => {
    resetForm();
    setDrawerOpen(true);
  };

  const openEditDrawer = (s: ApiSeller) => {
    setEditingId(s._id);
    setCompanyName(s.companyName);
    setContactName(s.contactName);
    setPhone(s.phone);
    setEmail(s.email ?? "");
    setTaxId(s.taxId ?? "");
    setNotes(s.notes ?? "");
    setLocation(s.location ?? null);
    setIsActive(s.isActive);
    setDrawerOpen(true);
  };

  const closeDrawer = () => {
    setDrawerOpen(false);
    resetForm();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim() || !contactName.trim() || !phone.trim()) return;
    setSaving(true);
    try {
      const dto: CreateSellerDto = {
        companyName: companyName.trim(),
        contactName: contactName.trim(),
        phone: phone.trim(),
        ...(email.trim() ? { email: email.trim() } : {}),
        ...(taxId.trim() ? { taxId: taxId.trim() } : {}),
        ...(location
          ? {
              location,
              ...(location.city && location.country
                ? {
                    address: {
                      street:
                        location.area ||
                        location.formattedAddress ||
                        location.city,
                      city: location.city,
                      ...(location.state ? { state: location.state } : {}),
                      postalCode: "0000",
                      country: location.country,
                    },
                  }
                : {}),
            }
          : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
        isActive,
      };
      if (editingId) {
        const updated = await adminSellersApi.update(accessToken, editingId, dto);
        setSellers((prev) =>
          prev.map((s) => (s._id === updated._id ? updated : s))
        );
        showToast(`Updated seller "${updated.companyName}"`);
      } else {
        const created = await adminSellersApi.create(accessToken, dto);
        setSellers((prev) => [created, ...prev]);
        showToast(`Created seller "${created.companyName}"`);
      }
      closeDrawer();
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Failed to save seller",
        "error"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (s: ApiSeller) => {
    try {
      const updated = await adminSellersApi.update(accessToken, s._id, {
        isActive: !s.isActive,
      });
      setSellers((prev) =>
        prev.map((item) => (item._id === updated._id ? updated : item))
      );
      showToast(
        updated.isActive
          ? `"${updated.companyName}" activated`
          : `"${updated.companyName}" marked inactive`
      );
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Failed to update seller status",
        "error"
      );
    }
  };

  const handleDelete = async (s: ApiSeller) => {
    if (!window.confirm(`Delete seller "${s.companyName}"?`)) return;
    try {
      await adminSellersApi.remove(accessToken, s._id);
      setSellers((prev) => prev.filter((item) => item._id !== s._id));
      if (editingId === s._id) closeDrawer();
      showToast(`Deleted "${s.companyName}"`);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Failed to delete seller",
        "error"
      );
    }
  };

  const filterChips: ReadonlyArray<{
    id: SellerFilter;
    label: string;
    count: number;
  }> = [
    { id: "all", label: "All", count: stats.total },
    { id: "active", label: "Active", count: stats.activeCount },
    { id: "inactive", label: "Inactive", count: stats.inactiveCount },
    { id: "has_account", label: "Portal Linked", count: stats.portalCount },
    { id: "no_account", label: "No Portal Login", count: stats.noAccountCount },
    { id: "can_edit", label: "Edit Permitted", count: stats.canEditCount },
    { id: "needs_location", label: "Needs Map Pin", count: stats.needsLocationCount },
  ];

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-5 lg:px-6">
      {/* Header Bar */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[26px] text-ink-900 sm:text-[32px]">
            Sellers &amp; Suppliers
          </h1>
          <p className="mt-0.5 text-[14px] text-slate-600">
            Manage wholesale suppliers, warehouse map coordinates, portal login
            credentials, and product editing permissions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleRefresh}
            disabled={loading}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Refresh
          </Button>
          <Button type="button" variant="primary" size="sm" onClick={openCreateDrawer}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Seller / Supplier
          </Button>
        </div>
      </div>

      {/* Decorated KPI Summary Strip */}
      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="flex items-center gap-3.5 rounded-[12px] border border-line-300 bg-surface p-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-green-600/20 bg-green-600/10 text-green-600">
            <Store className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-[12px] font-semibold text-slate-600">
              Total Suppliers
            </p>
            <div className="flex items-baseline gap-2">
              <p className="font-price text-[24px] text-ink-900">{stats.total}</p>
              <span className="text-[12px] font-semibold text-green-600">
                {stats.activeCount} active
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-[12px] border border-line-300 bg-surface p-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-green-600/20 bg-green-600/10 text-green-600">
            <UserCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-[12px] font-semibold text-slate-600">
              Portal Accounts
            </p>
            <div className="flex items-baseline gap-2">
              <p className="font-price text-[24px] text-ink-900">
                {stats.portalCount}
              </p>
              <span className="text-[12px] text-slate-600">
                of {stats.total} linked
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-[12px] border border-line-300 bg-surface p-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-line-300 bg-porcelain-100 text-ink-900">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-[12px] font-semibold text-slate-600">
              Catalog Editors
            </p>
            <div className="flex items-baseline gap-2">
              <p className="font-price text-[24px] text-ink-900">
                {stats.canEditCount}
              </p>
              <span className="text-[12px] text-slate-600">permitted</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-[12px] border border-line-300 bg-surface p-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-line-300 bg-porcelain-100 text-green-600">
            <MapPin className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-[12px] font-semibold text-slate-600">
              Map Coordinates
            </p>
            <div className="flex items-baseline gap-2">
              <p className="font-price text-[24px] text-ink-900">
                {stats.pinnedCount}
              </p>
              <span className="text-[12px] text-slate-600">
                Express ready
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Filter, Search & View Mode Toolbar */}
      <section className="mt-5 rounded-[12px] border border-line-300 bg-surface p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 lg:max-w-[380px]">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-600"
              aria-hidden="true"
            />
            <input
              type="search"
              placeholder="Search company, contact, phone, email, area..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="min-h-[42px] w-full rounded-[8px] border border-line-300 bg-porcelain-100 pl-9 pr-3 text-[14px] text-ink-900 placeholder:text-slate-600 focus:border-green-600 focus:bg-surface focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-semibold text-slate-600">
              Showing {filteredSellers.length} of {sellers.length}
            </span>
            <div
              role="group"
              aria-label="Directory view mode"
              className="inline-flex rounded-[8px] border border-line-300 bg-porcelain-100 p-0.5"
            >
              <button
                type="button"
                onClick={() => setViewMode("cards")}
                aria-pressed={viewMode === "cards"}
                className={[
                  "inline-flex min-h-[34px] items-center gap-1.5 rounded-[6px] px-2.5 text-[12px] font-semibold transition-colors cursor-pointer",
                  viewMode === "cards"
                    ? "bg-surface text-green-600"
                    : "text-slate-600 hover:text-ink-900",
                ].join(" ")}
              >
                <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                Cards
              </button>
              <button
                type="button"
                onClick={() => setViewMode("table")}
                aria-pressed={viewMode === "table"}
                className={[
                  "inline-flex min-h-[34px] items-center gap-1.5 rounded-[6px] px-2.5 text-[12px] font-semibold transition-colors cursor-pointer",
                  viewMode === "table"
                    ? "bg-surface text-green-600"
                    : "text-slate-600 hover:text-ink-900",
                ].join(" ")}
              >
                <List className="h-3.5 w-3.5" aria-hidden="true" />
                Table
              </button>
            </div>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5 border-t border-line-300 pt-3">
          {filterChips.map((chip) => {
            const active = filter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setFilter(chip.id)}
                className={[
                  "inline-flex min-h-[34px] items-center gap-1.5 rounded-[8px] border px-3 text-[12px] font-semibold transition-colors duration-150 cursor-pointer",
                  active
                    ? "border-green-600 bg-green-600 text-white"
                    : "border-line-300 bg-porcelain-100 text-ink-900 hover:border-green-600",
                ].join(" ")}
              >
                <span>{chip.label}</span>
                <span
                  className={[
                    "rounded-[4px] px-1.5 py-0.5 text-[10px] font-bold leading-none",
                    active
                      ? "bg-white/20 text-white"
                      : "bg-surface text-slate-600",
                  ].join(" ")}
                >
                  {chip.count}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Directory Content */}
      <div className="mt-5">
        {loading ? (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-48 animate-skeleton rounded-[12px] border border-line-300 bg-surface"
              />
            ))}
          </div>
        ) : sellers.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-[12px] border border-line-300 bg-surface px-6 py-14 text-center">
            <Building2 className="h-10 w-10 text-slate-600" aria-hidden="true" />
            <p className="mt-3 text-[17px] font-semibold text-ink-900">
              No sellers or suppliers added yet
            </p>
            <p className="mt-1 max-w-[420px] text-[14px] text-slate-600">
              Add your first wholesale supplier to pin their warehouse location,
              assign products, and issue seller portal credentials.
            </p>
            <Button
              type="button"
              variant="primary"
              className="mt-5"
              onClick={openCreateDrawer}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Seller / Supplier
            </Button>
          </div>
        ) : filteredSellers.length === 0 ? (
          <div className="rounded-[12px] border border-line-300 bg-surface p-10 text-center">
            <p className="text-[16px] font-semibold text-ink-900">
              No matching suppliers found
            </p>
            <p className="mt-1 text-[13px] text-slate-600">
              Try clearing your search or switching filter tabs.
            </p>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="mt-4"
              onClick={() => {
                setSearchQuery("");
                setFilter("all");
              }}
            >
              Reset filters
            </Button>
          </div>
        ) : viewMode === "cards" ? (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {filteredSellers.map((s) => {
              const rawAccount = s.account ?? s.user ?? null;
              const accountObj =
                rawAccount && typeof rawAccount === "object"
                  ? rawAccount
                  : null;
              const hasAccount = Boolean(rawAccount);
              const canEdit =
                accountObj?.canEditProducts ?? s.canEditProducts ?? false;
              const initials = getCompanyInitials(s.companyName);

              return (
                <article
                  key={s._id}
                  className="flex flex-col justify-between overflow-hidden rounded-[12px] border border-line-300 bg-surface transition-colors duration-150 hover:border-green-600"
                >
                  {/* Card Body */}
                  <div className="p-4 sm:p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-3.5">
                        <Link
                          href={`/admin/sellers/${s._id}`}
                          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[10px] border border-green-600/20 bg-green-600/10 font-display text-[16px] font-extrabold text-green-600 transition-colors hover:bg-green-600 hover:text-white"
                        >
                          {initials}
                        </Link>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              href={`/admin/sellers/${s._id}`}
                              className="truncate text-[18px] font-extrabold text-ink-900 hover:text-green-600 hover:underline font-display"
                            >
                              {s.companyName}
                            </Link>
                            <button
                              type="button"
                              onClick={() => handleToggleActive(s)}
                              title="Click to toggle active status"
                              className={[
                                "cursor-pointer rounded-[6px] border px-2 py-0.5 text-[11px] font-semibold transition-colors",
                                s.isActive
                                  ? "border-green-600/30 bg-green-600/10 text-green-600 hover:bg-green-600 hover:text-white"
                                  : "border-brick-600/30 bg-brick-600/10 text-brick-600 hover:bg-brick-600 hover:text-white",
                              ].join(" ")}
                            >
                              {s.isActive ? "Active" : "Inactive"}
                            </button>
                          </div>
                          {s.taxId ? (
                            <p className="mt-0.5 text-[12px] text-slate-600">
                              Tax / Trade ID:{" "}
                              <span className="font-semibold text-ink-900">
                                {s.taxId}
                              </span>
                            </p>
                          ) : (
                            <p className="mt-0.5 text-[12px] text-slate-600">
                              ID: <code>{s._id.slice(-8)}</code>
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditDrawer(s)}
                          aria-label={`Edit ${s.companyName}`}
                          title="Edit supplier details"
                          className="flex h-9 w-9 items-center justify-center rounded-[8px] border border-line-300 bg-porcelain-100 text-ink-900 transition-colors hover:border-green-600 hover:text-green-600 cursor-pointer"
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(s)}
                          aria-label={`Delete ${s.companyName}`}
                          title="Delete supplier"
                          className="flex h-9 w-9 items-center justify-center rounded-[8px] border border-line-300 bg-porcelain-100 text-slate-600 transition-colors hover:border-brick-600 hover:text-brick-600 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    {/* Aligned 2-Column Metadata Grid */}
                    <dl className="mt-4 grid grid-cols-1 gap-x-4 gap-y-2 border-t border-line-300 pt-3.5 text-[13px] sm:grid-cols-2">
                      <div className="flex items-center gap-2 text-ink-900">
                        <User
                          className="h-3.5 w-3.5 shrink-0 text-slate-600"
                          aria-hidden="true"
                        />
                        <span className="truncate font-semibold">
                          {s.contactName}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-ink-900">
                        <Phone
                          className="h-3.5 w-3.5 shrink-0 text-slate-600"
                          aria-hidden="true"
                        />
                        <span className="truncate">{s.phone}</span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-600">
                        <Mail
                          className="h-3.5 w-3.5 shrink-0 text-slate-600"
                          aria-hidden="true"
                        />
                        <span className="truncate">
                          {s.email || "No email set"}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <MapPin
                          className={`h-3.5 w-3.5 shrink-0 ${
                            s.location ? "text-green-600" : "text-slate-600"
                          }`}
                          aria-hidden="true"
                        />
                        {s.location ? (
                          <span className="truncate font-semibold text-green-600">
                            {formatSellerLocationText(s.location)}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openEditDrawer(s)}
                            className="truncate text-left font-semibold text-slate-600 hover:text-green-600 hover:underline cursor-pointer"
                          >
                            + Pin warehouse location
                          </button>
                        )}
                      </div>
                    </dl>

                    {s.notes ? (
                      <p className="mt-3 line-clamp-2 rounded-[8px] border border-line-300 bg-porcelain-100 px-3 py-2 text-[12px] text-slate-600">
                        {s.notes}
                      </p>
                    ) : null}
                  </div>

                  {/* Decorated Card Footer */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-300 bg-porcelain-100 px-4 py-2.5 sm:px-5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {hasAccount ? (
                        <span className="inline-flex items-center gap-1 rounded-[6px] border border-green-600/30 bg-surface px-2 py-0.5 text-[11px] font-semibold text-green-600">
                          <UserCheck className="h-3 w-3" aria-hidden="true" />
                          Portal Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-[6px] border border-line-300 bg-surface px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                          <UserX className="h-3 w-3" aria-hidden="true" />
                          No Portal Login
                        </span>
                      )}
                      {canEdit ? (
                        <span className="inline-flex items-center gap-1 rounded-[6px] border border-ink-900/20 bg-surface px-2 py-0.5 text-[11px] font-semibold text-ink-900">
                          <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                          Can Edit Products
                        </span>
                      ) : null}
                      {s.location ? (
                        <a
                          href={buildGoogleMapsUrl(
                            s.location.latitude,
                            s.location.longitude
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-[6px] border border-line-300 bg-surface px-2 py-0.5 text-[11px] font-semibold text-green-600 hover:border-green-600"
                        >
                          Map
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      ) : null}
                    </div>

                    <Link
                      href={`/admin/sellers/${s._id}`}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-[8px] border border-green-600 bg-surface px-3 text-[12px] font-semibold text-green-600 transition-colors hover:bg-green-600 hover:text-white"
                    >
                      <span>Profile &amp; Insights</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          /* Compact Aligned Table View */
          <div className="overflow-x-auto rounded-[12px] border border-line-300 bg-surface">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-line-300 bg-porcelain-100 text-[12px] font-semibold text-slate-600">
                  <th className="px-4 py-3">Supplier</th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3">Location</th>
                  <th className="px-4 py-3">Portal &amp; Permissions</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-300">
                {filteredSellers.map((s) => {
                  const rawAccount = s.account ?? s.user ?? null;
                  const accountObj =
                    rawAccount && typeof rawAccount === "object"
                      ? rawAccount
                      : null;
                  const hasAccount = Boolean(rawAccount);
                  const canEdit =
                    accountObj?.canEditProducts ?? s.canEditProducts ?? false;
                  return (
                    <tr key={s._id} className="hover:bg-porcelain-100/50">
                      <td className="px-4 py-3">
                        <Link
                          href={`/admin/sellers/${s._id}`}
                          className="font-semibold text-ink-900 hover:text-green-600 hover:underline"
                        >
                          {s.companyName}
                        </Link>
                        {s.taxId ? (
                          <p className="text-[11px] text-slate-600">
                            Tax: {s.taxId}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-ink-900">
                          {s.contactName}
                        </p>
                        <p className="text-[12px] text-slate-600">
                          {s.phone}
                          {s.email ? ` · ${s.email}` : ""}
                        </p>
                      </td>
                      <td className="max-w-[220px] px-4 py-3">
                        {s.location ? (
                          <a
                            href={buildGoogleMapsUrl(
                              s.location.latitude,
                              s.location.longitude
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[12px] font-semibold text-green-600 hover:underline"
                          >
                            <MapPin
                              className="h-3.5 w-3.5 shrink-0"
                              aria-hidden="true"
                            />
                            <span className="truncate">
                              {formatSellerLocationText(s.location)}
                            </span>
                          </a>
                        ) : (
                          <span className="text-[12px] text-slate-600">
                            Not pinned
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          <span
                            className={`rounded-[6px] border px-2 py-0.5 text-[11px] font-semibold ${
                              hasAccount
                                ? "border-green-600/30 bg-green-600/10 text-green-600"
                                : "border-line-300 bg-porcelain-100 text-slate-600"
                            }`}
                          >
                            {hasAccount ? "Portal Active" : "No Login"}
                          </span>
                          {canEdit ? (
                            <span className="rounded-[6px] border border-line-300 bg-porcelain-100 px-2 py-0.5 text-[11px] font-semibold text-ink-900">
                              Can Edit
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(s)}
                          className={`cursor-pointer rounded-[6px] border px-2 py-0.5 text-[11px] font-semibold ${
                            s.isActive
                              ? "border-green-600/30 bg-green-600/10 text-green-600"
                              : "border-brick-600/30 bg-brick-600/10 text-brick-600"
                          }`}
                        >
                          {s.isActive ? "Active" : "Inactive"}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            href={`/admin/sellers/${s._id}`}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-[8px] border border-green-600 bg-surface px-2.5 text-[12px] font-semibold text-green-600 hover:bg-green-600 hover:text-white"
                          >
                            Manage
                            <ArrowRight className="h-3 w-3" aria-hidden="true" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => openEditDrawer(s)}
                            aria-label={`Edit ${s.companyName}`}
                            className="flex h-[34px] w-[34px] items-center justify-center rounded-[8px] border border-line-300 text-ink-900 hover:border-green-600 cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(s)}
                            aria-label={`Delete ${s.companyName}`}
                            className="flex h-[34px] w-[34px] items-center justify-center rounded-[8px] border border-line-300 text-slate-600 hover:border-brick-600 hover:text-brick-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Smooth Slide-Over Drawer for Creating / Editing Seller & Warehouse Location */}
      <Drawer
        open={drawerOpen}
        onClose={closeDrawer}
        title={editingId ? "Edit Seller / Supplier" : "Add New Seller / Supplier"}
        maxWidthClass="max-w-full sm:max-w-[580px]"
        footer={
          <div className="flex items-center justify-end gap-2.5">
            <Button type="button" variant="secondary" onClick={closeDrawer}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="seller-drawer-form"
              variant="primary"
              isLoading={saving}
            >
              {editingId ? "Save Changes" : "Create Seller"}
            </Button>
          </div>
        }
      >
        <form
          id="seller-drawer-form"
          onSubmit={handleSubmit}
          className="flex flex-col gap-5"
        >
          <div className="rounded-[10px] border border-line-300 bg-porcelain-100 p-4">
            <h3 className="mb-3 text-[14px] font-bold uppercase tracking-wide text-ink-900">
              1. Business &amp; Contact Information
            </h3>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Input
                  id="seller-company"
                  label="Company / Supplier Name"
                  placeholder="e.g. Padma Agro Wholesale Ltd."
                  required
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                />
              </div>
              <Input
                id="seller-contact"
                label="Contact Person"
                placeholder="Full name"
                required
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
              />
              <Input
                id="seller-phone"
                label="Phone Number"
                placeholder="+880 17..."
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
              <Input
                id="seller-email"
                label="Email (optional)"
                type="email"
                placeholder="supplier@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <Input
                id="seller-tax"
                label="Tax / Trade ID (optional)"
                placeholder="BIN / TIN"
                value={taxId}
                onChange={(e) => setTaxId(e.target.value)}
              />
            </div>

            <label className="mt-3.5 flex min-h-[40px] cursor-pointer items-center gap-2 rounded-[8px] border border-line-300 bg-surface px-3 text-[13px] font-semibold text-ink-900">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 accent-green-600"
              />
              Active supplier (eligible for storefront &amp; Express matching)
            </label>
          </div>

          <div className="rounded-[10px] border border-line-300 bg-porcelain-100 p-4">
            <h3 className="mb-1 text-[14px] font-bold uppercase tracking-wide text-ink-900">
              2. Warehouse Location Pin
            </h3>
            <p className="mb-3 text-[12px] text-slate-600">
              Search or click on the map so buyers using Express Delivery can
              discover products within range.
            </p>
            <OsmLocationPicker value={location} onChange={setLocation} />
          </div>

          <Textarea
            id="seller-notes"
            label="Internal Admin Notes (optional)"
            placeholder="Lead times, dispatch warehouse hours, minimum order notes..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </form>
      </Drawer>
    </div>
  );
}
