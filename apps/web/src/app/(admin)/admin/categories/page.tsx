"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  CornerDownRight,
  ExternalLink,
  FolderTree,
  Layers,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useAccessToken, useIsAdmin } from "@/stores/authStore";
import { useAppDataStore } from "@/stores/appDataStore";
import { useSiteSettingsStore } from "@/stores/siteSettingsStore";
import { useToastStore } from "@/stores/toastStore";
import { ApiError, adminCategoriesApi } from "@/lib/api-client";
import type { ApiCategory, SeoMetadata } from "@/lib/api-types";
import { resolveApiCategorySector } from "@/lib/mappers";
import {
  getSectorMeta,
  SECTORS,
  type SectorSlug,
} from "@/lib/sectors";
import { useMounted } from "@/lib/useMounted";
import { Button } from "@/components/ui/Button";
import { Drawer } from "@/components/ui/Drawer";
import { Input, Select, Textarea } from "@/components/ui/Input";
import {
  cleanSeoMetadataPayload,
  SeoMetadataFields,
} from "@/components/admin/SeoMetadataFields";

type StatusFilter = "all" | "active" | "inactive" | "top_level" | "subcategories";
type ViewMode = "grouped" | "table";

function resolveParentId(cat: ApiCategory): string {
  if (!cat.parentCategory) return "";
  return typeof cat.parentCategory === "object"
    ? cat.parentCategory._id
    : String(cat.parentCategory);
}

function resolveParentName(
  cat: ApiCategory,
  byId: Map<string, ApiCategory>
): string | null {
  if (!cat.parentCategory) return null;
  if (typeof cat.parentCategory === "object") {
    return cat.parentCategory.name;
  }
  return byId.get(cat.parentCategory)?.name ?? null;
}

export default function AdminCategoriesPage() {
  const router = useRouter();
  const hydrated = useMounted();
  const accessToken = useAccessToken();
  const isAdmin = useIsAdmin();
  const fetchCatalog = useAppDataStore((s) => s.fetchCatalog);
  const siteSettings = useSiteSettingsStore((s) => s.settings);
  const showToast = useToastStore((s) => s.showToast);

  const [categories, setCategories] = useState<ApiCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Filters & view state
  const [sectorFilter, setSectorFilter] = useState<"all" | SectorSlug>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<ViewMode>("grouped");

  // Slide-over Drawer form state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [sector, setSector] = useState<SectorSlug>("khaddo");
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [parentCategory, setParentCategory] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [seo, setSeo] = useState<SeoMetadata>({});

  useEffect(() => {
    if (!hydrated) return;
    if (!accessToken || !isAdmin) {
      router.replace("/account/login");
      return;
    }

    let cancelled = false;
    adminCategoriesApi
      .list(accessToken, { includeInactive: "true" })
      .then((list) => {
        if (cancelled) return;
        setCategories(list);
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        showToast(
          err instanceof ApiError ? err.message : "Failed to load categories",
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
      const list = await adminCategoriesApi.list(accessToken, {
        includeInactive: "true",
      });
      setCategories(list);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Failed to load categories",
        "error"
      );
    } finally {
      setLoading(false);
    }
  };

  const categoryById = useMemo(() => {
    const map = new Map<string, ApiCategory>();
    for (const c of categories) map.set(c._id, c);
    return map;
  }, [categories]);

  const stats = useMemo(() => {
    let activeCount = 0;
    let topLevelCount = 0;
    let seoConfiguredCount = 0;
    const bySector: Record<SectorSlug, number> = {
      khaddo: 0,
      bostro: 0,
      basosthan: 0,
    };

    for (const c of categories) {
      if (c.isActive) activeCount++;
      if (!resolveParentId(c)) topLevelCount++;
      if (c.seo?.metaTitle?.trim() || c.seo?.metaDescription?.trim()) {
        seoConfiguredCount++;
      }
      const sec = resolveApiCategorySector(c);
      if (sec) bySector[sec]++;
    }

    return {
      total: categories.length,
      activeCount,
      inactiveCount: categories.length - activeCount,
      topLevelCount,
      subCount: categories.length - topLevelCount,
      seoConfiguredCount,
      bySector,
    };
  }, [categories]);

  const filteredCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return categories.filter((c) => {
      const resolvedSec = resolveApiCategorySector(c);
      if (sectorFilter !== "all" && resolvedSec !== sectorFilter) return false;

      const parentId = resolveParentId(c);
      if (statusFilter === "active" && !c.isActive) return false;
      if (statusFilter === "inactive" && c.isActive) return false;
      if (statusFilter === "top_level" && Boolean(parentId)) return false;
      if (statusFilter === "subcategories" && !parentId) return false;

      if (!q) return true;
      const parentName = resolveParentName(c, categoryById)?.toLowerCase() ?? "";
      return (
        c.name.toLowerCase().includes(q) ||
        c.slug.toLowerCase().includes(q) ||
        (c.description ?? "").toLowerCase().includes(q) ||
        parentName.includes(q)
      );
    });
  }, [categories, sectorFilter, statusFilter, searchQuery, categoryById]);

  const groupedSections = useMemo(() => {
    const groups: Array<{
      key: string;
      slug?: SectorSlug;
      label: string;
      englishLabel: string;
      subtitle: string;
      items: ApiCategory[];
    }> = [];

    for (const sec of SECTORS) {
      if (sectorFilter !== "all" && sectorFilter !== sec.slug) continue;
      const items = filteredCategories.filter(
        (c) => resolveApiCategorySector(c) === sec.slug
      );
      groups.push({
        key: sec.slug,
        slug: sec.slug,
        label: sec.label,
        englishLabel: sec.englishLabel,
        subtitle: sec.subtitle,
        items,
      });
    }

    if (sectorFilter === "all") {
      const unassigned = filteredCategories.filter(
        (c) => !resolveApiCategorySector(c)
      );
      if (unassigned.length > 0) {
        groups.push({
          key: "unassigned",
          label: "Unassigned Section",
          englishLabel: "Unassigned",
          subtitle: "Assign a section so these appear under খাদ্য, বস্ত্র, or বাসস্থান",
          items: unassigned,
        });
      }
    }

    return groups;
  }, [filteredCategories, sectorFilter]);

  const availableParents = useMemo(() => {
    return categories.filter(
      (c) => c._id !== editingId && resolveApiCategorySector(c) === sector
    );
  }, [categories, editingId, sector]);

  if (!hydrated || !accessToken || !isAdmin) return null;

  const resetForm = (defaultSector: SectorSlug = "khaddo") => {
    setEditingId(null);
    setSector(defaultSector);
    setName("");
    setSlug("");
    setDescription("");
    setParentCategory("");
    setIsActive(true);
    setSeo({});
  };

  const openCreateDrawer = (presetSector?: SectorSlug) => {
    const targetSector =
      presetSector ?? (sectorFilter !== "all" ? sectorFilter : "khaddo");
    resetForm(targetSector);
    setDrawerOpen(true);
  };

  const openEditDrawer = (cat: ApiCategory) => {
    setEditingId(cat._id);
    setSector(resolveApiCategorySector(cat) ?? "khaddo");
    setName(cat.name);
    setSlug(cat.slug);
    setDescription(cat.description ?? "");
    setParentCategory(resolveParentId(cat));
    setIsActive(cat.isActive);
    setSeo(cat.seo ?? {});
    setDrawerOpen(true);
  };

  const closeDrawer = () => {
    setDrawerOpen(false);
    resetForm();
  };

  const handleSectorChangeInForm = (nextSector: SectorSlug) => {
    setSector(nextSector);
    if (parentCategory) {
      const parentObj = categoryById.get(parentCategory);
      if (parentObj && resolveApiCategorySector(parentObj) !== nextSector) {
        setParentCategory("");
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const dto = {
        name: name.trim(),
        sector,
        ...(slug.trim() ? { slug: slug.trim() } : {}),
        ...(description.trim() ? { description: description.trim() } : {}),
        ...(parentCategory ? { parentCategory } : {}),
        isActive,
        seo: cleanSeoMetadataPayload(seo),
      };
      if (editingId) {
        const updated = await adminCategoriesApi.patch(
          accessToken,
          editingId,
          dto
        );
        setCategories((prev) =>
          prev.map((c) => (c._id === updated._id ? updated : c))
        );
        showToast(`Updated "${updated.name}"`);
      } else {
        const created = await adminCategoriesApi.create(accessToken, dto);
        setCategories((prev) => [created, ...prev]);
        showToast(`Created "${created.name}"`);
      }
      fetchCatalog(true);
      closeDrawer();
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Failed to save category",
        "error"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (cat: ApiCategory) => {
    try {
      const updated = await adminCategoriesApi.patch(accessToken, cat._id, {
        isActive: !cat.isActive,
      });
      setCategories((prev) =>
        prev.map((c) => (c._id === updated._id ? updated : c))
      );
      fetchCatalog(true);
      showToast(
        updated.isActive
          ? `"${updated.name}" is now visible on storefront`
          : `"${updated.name}" hidden from storefront`
      );
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Failed to toggle category",
        "error"
      );
    }
  };

  const handleDelete = async (cat: ApiCategory) => {
    if (!window.confirm(`Delete category "${cat.name}"?`)) return;
    try {
      await adminCategoriesApi.remove(accessToken, cat._id);
      setCategories((prev) => prev.filter((c) => c._id !== cat._id));
      if (editingId === cat._id) closeDrawer();
      fetchCatalog(true);
      showToast(`Deleted "${cat.name}"`);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Failed to delete category",
        "error"
      );
    }
  };

  const statusChips: ReadonlyArray<{
    id: StatusFilter;
    label: string;
    count: number;
  }> = [
    { id: "all", label: "All", count: stats.total },
    { id: "active", label: "Active", count: stats.activeCount },
    { id: "inactive", label: "Hidden", count: stats.inactiveCount },
    { id: "top_level", label: "Top-Level", count: stats.topLevelCount },
    { id: "subcategories", label: "Subcategories", count: stats.subCount },
  ];

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-5 lg:px-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[26px] text-ink-900 sm:text-[32px]">
            Categories &amp; Taxonomy
          </h1>
          <p className="mt-0.5 text-[14px] text-slate-600">
            Organize catalog categories under{" "}
            <span className="font-bn font-semibold text-ink-900">খাদ্য</span>,{" "}
            <span className="font-bn font-semibold text-ink-900">বস্ত্র</span>,
            and{" "}
            <span className="font-bn font-semibold text-ink-900">বাসস্থান</span>
            , parent trees, and category SEO metadata.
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
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => openCreateDrawer()}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Category
          </Button>
        </div>
      </div>

      {/* Interactive Sector & Summary KPI Cards */}
      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setSectorFilter("all")}
          className={[
            "flex cursor-pointer items-center gap-3.5 rounded-[12px] border p-4 text-left transition-colors",
            sectorFilter === "all"
              ? "border-green-600 bg-surface"
              : "border-line-300 bg-surface hover:border-green-600",
          ].join(" ")}
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-green-600/20 bg-green-600/10 text-green-600">
            <FolderTree className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-[12px] font-semibold text-slate-600">
              All Categories
            </p>
            <div className="flex items-baseline gap-2">
              <p className="font-price text-[24px] text-ink-900">
                {stats.total}
              </p>
              <span className="text-[12px] font-semibold text-green-600">
                {stats.activeCount} live
              </span>
            </div>
          </div>
        </button>

        {SECTORS.map((sec) => {
          const active = sectorFilter === sec.slug;
          const count = stats.bySector[sec.slug];
          return (
            <button
              key={sec.slug}
              type="button"
              onClick={() => setSectorFilter(active ? "all" : sec.slug)}
              className={[
                "flex cursor-pointer items-center justify-between gap-3 rounded-[12px] border p-4 text-left transition-colors",
                active
                  ? "border-green-600 bg-green-600 text-white"
                  : "border-line-300 bg-surface hover:border-green-600",
              ].join(" ")}
            >
              <div className="min-w-0">
                <p
                  className={`font-bn truncate text-[17px] font-bold leading-snug ${
                    active ? "text-white" : "text-ink-900"
                  }`}
                >
                  {sec.label}
                </p>
                <p
                  className={`truncate text-[12px] font-semibold ${
                    active ? "text-white/85" : "text-slate-600"
                  }`}
                >
                  {sec.englishLabel}
                </p>
              </div>
              <span
                className={`font-price shrink-0 rounded-[8px] border px-2.5 py-1 text-[18px] ${
                  active
                    ? "border-white/25 bg-white/15 text-white"
                    : "border-line-300 bg-porcelain-100 text-ink-900"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search, Status Filters & View Mode Toolbar */}
      <section className="mt-5 rounded-[12px] border border-line-300 bg-surface p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 lg:max-w-[380px]">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-600"
              aria-hidden="true"
            />
            <input
              type="search"
              placeholder="Search categories by name, slug, parent..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="min-h-[42px] w-full rounded-[8px] border border-line-300 bg-porcelain-100 pl-9 pr-3 text-[14px] text-ink-900 placeholder:text-slate-600 focus:border-green-600 focus:bg-surface focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-[13px] font-semibold text-slate-600">
              Showing {filteredCategories.length} of {categories.length} ·{" "}
              <span className="text-green-600">
                {stats.seoConfiguredCount} SEO ready
              </span>
            </span>

            <div
              role="group"
              aria-label="Category view mode"
              className="inline-flex rounded-[8px] border border-line-300 bg-porcelain-100 p-0.5"
            >
              <button
                type="button"
                onClick={() => setViewMode("grouped")}
                aria-pressed={viewMode === "grouped"}
                className={[
                  "inline-flex min-h-[34px] items-center gap-1.5 rounded-[6px] px-2.5 text-[12px] font-semibold transition-colors cursor-pointer",
                  viewMode === "grouped"
                    ? "bg-surface text-green-600"
                    : "text-slate-600 hover:text-ink-900",
                ].join(" ")}
              >
                <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                By Section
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
          {statusChips.map((chip) => {
            const active = statusFilter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setStatusFilter(chip.id)}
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

      {/* Main Content */}
      <div className="mt-5">
        {loading ? (
          <div className="grid grid-cols-1 gap-4">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-36 animate-skeleton rounded-[12px] border border-line-300 bg-surface"
              />
            ))}
          </div>
        ) : categories.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-[12px] border border-line-300 bg-surface px-6 py-14 text-center">
            <Layers className="h-10 w-10 text-slate-600" aria-hidden="true" />
            <p className="mt-3 text-[17px] font-semibold text-ink-900">
              No categories created yet
            </p>
            <p className="mt-1 max-w-[420px] text-[14px] text-slate-600">
              Create categories under খাদ্য, বস্ত্র, or বাসস্থান so products and
              storefront navigation stay cleanly organized.
            </p>
            <Button
              type="button"
              variant="primary"
              className="mt-5"
              onClick={() => openCreateDrawer()}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add First Category
            </Button>
          </div>
        ) : filteredCategories.length === 0 ? (
          <div className="rounded-[12px] border border-line-300 bg-surface p-10 text-center">
            <p className="text-[16px] font-semibold text-ink-900">
              No categories match these filters
            </p>
            <p className="mt-1 text-[13px] text-slate-600">
              Try clearing your search query or switching section/status filters.
            </p>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="mt-4"
              onClick={() => {
                setSectorFilter("all");
                setStatusFilter("all");
                setSearchQuery("");
              }}
            >
              Reset filters
            </Button>
          </div>
        ) : viewMode === "grouped" ? (
          <div className="flex flex-col gap-5">
            {groupedSections.map((group) => (
              <section
                key={group.key}
                className="overflow-hidden rounded-[12px] border border-line-300 bg-surface"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-300 bg-porcelain-100 px-5 py-3.5">
                  <div className="flex flex-wrap items-baseline gap-2.5">
                    <h2 className="font-bn text-[20px] font-bold leading-snug text-ink-900">
                      {group.label}
                    </h2>
                    <span className="font-sans text-[13px] font-semibold text-slate-600">
                      {group.englishLabel} · {group.subtitle}
                    </span>
                    <span className="rounded-[6px] border border-line-300 bg-surface px-2 py-0.5 text-[11px] font-bold text-ink-900">
                      {group.items.length}{" "}
                      {group.items.length === 1 ? "category" : "categories"}
                    </span>
                  </div>

                  {group.slug ? (
                    <button
                      type="button"
                      onClick={() => openCreateDrawer(group.slug)}
                      className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-[8px] border border-green-600 bg-surface px-3 text-[12px] font-semibold text-green-600 transition-colors hover:bg-green-600 hover:text-white"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      Add in {group.englishLabel}
                    </button>
                  ) : null}
                </div>

                {group.items.length === 0 ? (
                  <div className="px-5 py-8 text-center text-[13px] text-slate-600">
                    No categories in {group.label} matching current filters.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3 p-4 md:grid-cols-2 xl:grid-cols-3">
                    {group.items.map((cat) => {
                      const parentName = resolveParentName(cat, categoryById);
                      const hasSeo = Boolean(
                        cat.seo?.metaTitle?.trim() ||
                          cat.seo?.metaDescription?.trim()
                      );

                      return (
                        <article
                          key={cat._id}
                          className="flex flex-col justify-between rounded-[10px] border border-line-300 bg-surface p-4 transition-colors duration-150 hover:border-green-600"
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <h3 className="truncate font-sans text-[16px] font-bold text-ink-900">
                                  {cat.name}
                                </h3>
                                <p className="mt-0.5 truncate text-[12px] text-slate-600">
                                  <code>/category/{cat.slug}</code>
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleToggleActive(cat)}
                                title="Click to toggle storefront visibility"
                                className={[
                                  "shrink-0 cursor-pointer rounded-[6px] border px-2 py-0.5 text-[11px] font-semibold transition-colors",
                                  cat.isActive
                                    ? "border-green-600/30 bg-green-600/10 text-green-600 hover:bg-green-600 hover:text-white"
                                    : "border-line-300 bg-porcelain-100 text-slate-600 hover:border-ink-900",
                                ].join(" ")}
                              >
                                {cat.isActive ? "Active" : "Hidden"}
                              </button>
                            </div>

                            {parentName ? (
                              <p className="mt-2 inline-flex items-center gap-1 rounded-[6px] border border-line-300 bg-porcelain-100 px-2 py-0.5 text-[11px] font-semibold text-ink-900">
                                <CornerDownRight
                                  className="h-3 w-3 text-green-600"
                                  aria-hidden="true"
                                />
                                Child of {parentName}
                              </p>
                            ) : null}

                            {cat.description ? (
                              <p className="mt-2 line-clamp-2 text-[13px] text-slate-600">
                                {cat.description}
                              </p>
                            ) : (
                              <p className="mt-2 text-[12px] text-slate-600/80">
                                No description added
                              </p>
                            )}
                          </div>

                          <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-line-300 pt-3">
                            <span
                              className={`inline-flex items-center gap-1 rounded-[6px] border px-2 py-0.5 text-[11px] font-semibold ${
                                hasSeo
                                  ? "border-green-600/30 bg-green-600/10 text-green-600"
                                  : "border-line-300 bg-porcelain-100 text-slate-600"
                              }`}
                            >
                              {hasSeo ? (
                                <>
                                  <CheckCircle2
                                    className="h-3 w-3"
                                    aria-hidden="true"
                                  />
                                  SEO Ready
                                </>
                              ) : (
                                <>
                                  <Sparkles
                                    className="h-3 w-3"
                                    aria-hidden="true"
                                  />
                                  Default Meta
                                </>
                              )}
                            </span>

                            <div className="flex items-center gap-1.5">
                              <Link
                                href={`/category/${cat.slug}`}
                                target="_blank"
                                aria-label={`View ${cat.name} on storefront`}
                                title="View on storefront"
                                className="flex h-8 w-8 items-center justify-center rounded-[8px] border border-line-300 text-slate-600 hover:border-green-600 hover:text-green-600"
                              >
                                <ExternalLink
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                              </Link>
                              <button
                                type="button"
                                onClick={() => openEditDrawer(cat)}
                                aria-label={`Edit ${cat.name}`}
                                title="Edit category"
                                className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[8px] border border-line-300 bg-porcelain-100 px-2.5 text-[12px] font-semibold text-ink-900 hover:border-green-600 hover:text-green-600"
                              >
                                <Pencil
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDelete(cat)}
                                aria-label={`Delete ${cat.name}`}
                                title="Delete category"
                                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-[8px] border border-line-300 text-slate-600 hover:border-brick-600 hover:text-brick-600"
                              >
                                <Trash2
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                              </button>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            ))}
          </div>
        ) : (
          /* Table View */
          <div className="overflow-x-auto rounded-[12px] border border-line-300 bg-surface">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-line-300 bg-porcelain-100 text-[12px] font-semibold text-slate-600">
                  <th className="px-4 py-3">Category &amp; Slug</th>
                  <th className="px-4 py-3">Section</th>
                  <th className="px-4 py-3">Parent</th>
                  <th className="px-4 py-3">SEO</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-300">
                {filteredCategories.map((cat) => {
                  const secSlug = resolveApiCategorySector(cat);
                  const secMeta = secSlug ? getSectorMeta(secSlug) : undefined;
                  const parentName = resolveParentName(cat, categoryById);
                  const hasSeo = Boolean(
                    cat.seo?.metaTitle?.trim() ||
                      cat.seo?.metaDescription?.trim()
                  );
                  return (
                    <tr key={cat._id} className="hover:bg-porcelain-100/50">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-ink-900">{cat.name}</p>
                        <p className="text-[12px] text-slate-600">
                          <code>/{cat.slug}</code>
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        {secMeta ? (
                          <span className="inline-flex items-center gap-1.5 rounded-[6px] border border-green-600/30 bg-green-600/10 px-2 py-0.5 text-[12px] font-semibold text-green-600">
                            <span className="font-bn">{secMeta.label}</span>
                            <span className="text-[11px] opacity-80">
                              ({secMeta.englishLabel})
                            </span>
                          </span>
                        ) : (
                          <span className="text-[12px] text-slate-600">
                            Unassigned
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-ink-900">
                        {parentName || (
                          <span className="text-slate-600">Top-level</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-[6px] border px-2 py-0.5 text-[11px] font-semibold ${
                            hasSeo
                              ? "border-green-600/30 bg-green-600/10 text-green-600"
                              : "border-line-300 bg-porcelain-100 text-slate-600"
                          }`}
                        >
                          {hasSeo ? "SEO Ready" : "Default"}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(cat)}
                          className={`cursor-pointer rounded-[6px] border px-2 py-0.5 text-[11px] font-semibold ${
                            cat.isActive
                              ? "border-green-600/30 bg-green-600/10 text-green-600"
                              : "border-line-300 bg-porcelain-100 text-slate-600"
                          }`}
                        >
                          {cat.isActive ? "Active" : "Hidden"}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditDrawer(cat)}
                            aria-label={`Edit ${cat.name}`}
                            className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-[8px] border border-line-300 bg-surface px-2.5 text-[12px] font-semibold text-ink-900 hover:border-green-600 hover:text-green-600"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(cat)}
                            aria-label={`Delete ${cat.name}`}
                            className="flex h-[34px] w-[34px] cursor-pointer items-center justify-center rounded-[8px] border border-line-300 text-slate-600 hover:border-brick-600 hover:text-brick-600"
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

      {/* Slide-Over Drawer for Creating / Editing Category + SEO */}
      <Drawer
        open={drawerOpen}
        onClose={closeDrawer}
        title={editingId ? "Edit Category" : "New Category"}
        maxWidthClass="max-w-full sm:max-w-[580px]"
        footer={
          <div className="flex items-center justify-end gap-2.5">
            <Button type="button" variant="secondary" onClick={closeDrawer}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="category-drawer-form"
              variant="primary"
              isLoading={saving}
            >
              {editingId ? "Save Category" : "Create Category"}
            </Button>
          </div>
        }
      >
        <form
          id="category-drawer-form"
          onSubmit={handleSubmit}
          className="flex flex-col gap-5"
        >
          {/* 1. Primary Section & Hierarchy */}
          <div className="rounded-[10px] border border-line-300 bg-porcelain-100 p-4">
            <h3 className="mb-3 text-[13px] font-bold uppercase tracking-wide text-ink-900">
              1. Primary Section &amp; Hierarchy
            </h3>

            <div className="grid grid-cols-3 gap-2">
              {SECTORS.map((sec) => {
                const selected = sector === sec.slug;
                return (
                  <button
                    key={sec.slug}
                    type="button"
                    onClick={() => handleSectorChangeInForm(sec.slug)}
                    className={[
                      "flex cursor-pointer flex-col items-center justify-center rounded-[8px] border px-2 py-2.5 text-center transition-colors",
                      selected
                        ? "border-green-600 bg-green-600 text-white"
                        : "border-line-300 bg-surface text-ink-900 hover:border-green-600",
                    ].join(" ")}
                  >
                    <span className="font-bn text-[16px] font-bold leading-snug">
                      {sec.label}
                    </span>
                    <span
                      className={`text-[11px] font-semibold ${
                        selected ? "text-white/85" : "text-slate-600"
                      }`}
                    >
                      {sec.englishLabel}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-3.5">
              <Select
                id="cat-parent"
                label={`Parent category in ${getSectorMeta(sector)?.englishLabel ?? sector} (optional)`}
                value={parentCategory}
                onChange={(e) => setParentCategory(e.target.value)}
              >
                <option value="">Top-level category</option>
                {availableParents.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>

            <label className="mt-3.5 flex min-h-[40px] cursor-pointer items-center gap-2 rounded-[8px] border border-line-300 bg-surface px-3 text-[13px] font-semibold text-ink-900">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 accent-green-600"
              />
              Visible on storefront &amp; mega menu (isActive)
            </label>
          </div>

          {/* 2. Category Details */}
          <div className="rounded-[10px] border border-line-300 bg-porcelain-100 p-4">
            <h3 className="mb-3 text-[13px] font-bold uppercase tracking-wide text-ink-900">
              2. Category Details
            </h3>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <Input
                id="cat-name"
                label="Category Name"
                placeholder="e.g. Rice & Grains"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <Input
                id="cat-slug"
                label="URL Slug (optional)"
                placeholder="auto-generated-if-empty"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
              />
              <div className="sm:col-span-2">
                <Textarea
                  id="cat-desc"
                  label="Description (optional)"
                  placeholder="Short wholesale overview displayed on category pages..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
            </div>
          </div>

          {/* 3. SEO & Search Metadata */}
          <div className="rounded-[10px] border border-line-300 bg-porcelain-100 p-4">
            <h3 className="mb-3 text-[13px] font-bold uppercase tracking-wide text-ink-900">
              3. SEO &amp; Search Appearance
            </h3>
            <SeoMetadataFields
              value={seo}
              onChange={setSeo}
              fallbackTitle={name ? `${name} — Wholesale Catalog` : ""}
              fallbackDescription={description}
              previewPath={`/category/${slug.trim() || "category-slug"}`}
              baseUrl={
                siteSettings?.seo?.canonicalBaseUrl || "https://aarots.com"
              }
              idPrefix="cat-seo"
            />
          </div>
        </form>
      </Drawer>
    </div>
  );
}
