"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";
import { useAccessToken, useIsAdmin } from "@/stores/authStore";
import { useAppDataStore } from "@/stores/appDataStore";
import { useToastStore } from "@/stores/toastStore";
import { ApiError, adminCategoriesApi } from "@/lib/api-client";
import type { ApiCategory, SeoMetadata } from "@/lib/api-types";
import { resolveApiCategorySector } from "@/lib/mappers";
import { getSectorLabel, SECTORS, type SectorSlug } from "@/lib/sectors";
import { useMounted } from "@/lib/useMounted";
import { Button } from "@/components/ui/Button";
import { Input, Select, Textarea } from "@/components/ui/Input";
import {
  cleanSeoMetadataPayload,
  SeoMetadataFields,
} from "@/components/admin/SeoMetadataFields";
import { useSiteSettingsStore } from "@/stores/siteSettingsStore";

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
  const [sectorFilter, setSectorFilter] = useState<"all" | SectorSlug>("all");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [sector, setSector] = useState<SectorSlug>("khaddo");
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [parentCategory, setParentCategory] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [seo, setSeo] = useState<SeoMetadata>({});

  const loadCategories = useCallback(async () => {
    if (!accessToken || !isAdmin) return;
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
  }, [accessToken, isAdmin, showToast]);

  useEffect(() => {
    if (!hydrated) return;
    if (!accessToken || !isAdmin) {
      router.replace("/admin/login");
      return;
    }
    loadCategories();
  }, [hydrated, accessToken, isAdmin, router, loadCategories]);

  const filteredCategories = useMemo(() => {
    if (sectorFilter === "all") return categories;
    return categories.filter(
      (c) => resolveApiCategorySector(c) === sectorFilter
    );
  }, [categories, sectorFilter]);

  if (!hydrated || !accessToken || !isAdmin) return null;

  const resetForm = () => {
    setEditingId(null);
    setSector("khaddo");
    setName("");
    setSlug("");
    setDescription("");
    setParentCategory("");
    setIsActive(true);
    setSeo({});
  };

  const handleEdit = (cat: ApiCategory) => {
    setEditingId(cat._id);
    setSector(resolveApiCategorySector(cat) ?? "khaddo");
    setName(cat.name);
    setSlug(cat.slug);
    setDescription(cat.description ?? "");
    setParentCategory(
      cat.parentCategory && typeof cat.parentCategory === "object"
        ? cat.parentCategory._id
        : typeof cat.parentCategory === "string"
          ? cat.parentCategory
          : ""
    );
    setIsActive(cat.isActive);
    setSeo(cat.seo ?? {});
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
      resetForm();
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Failed to save category",
        "error"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (cat: ApiCategory) => {
    if (!window.confirm(`Delete category "${cat.name}"?`)) return;
    try {
      await adminCategoriesApi.remove(accessToken, cat._id);
      setCategories((prev) => prev.filter((c) => c._id !== cat._id));
      fetchCatalog(true);
      showToast(`Deleted "${cat.name}"`);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Failed to delete category",
        "error"
      );
    }
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-5 lg:px-6">
      <h1 className="text-[26px] text-ink-900 sm:text-[32px]">Categories</h1>
      <p className="text-[14px] text-slate-600">
        Structure categories under খাদ্য, বস্ত্র, or বাসস্থান via{" "}
        <code>/api/v1/admin/categories</code>.
      </p>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="h-fit rounded-[12px] border border-line-300 bg-surface p-5 lg:col-span-4">
          <h2 className="text-[18px] text-ink-900">
            {editingId ? "Edit category" : "New category"}
          </h2>
          <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3.5">
            <Select
              id="cat-sector"
              label="Primary section (খাদ্য / বস্ত্র / বাসস্থান)"
              required
              value={sector}
              onChange={(e) => setSector(e.target.value as SectorSlug)}
            >
              {SECTORS.map((sec) => (
                <option key={sec.slug} value={sec.slug}>
                  {sec.label} ({sec.slug})
                </option>
              ))}
            </Select>

            <Input
              id="cat-name"
              label="Category name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <Input
              id="cat-slug"
              label="Slug (optional)"
              placeholder="auto-generated-if-empty"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
            />
            <Select
              id="cat-parent"
              label="Parent category (optional)"
              value={parentCategory}
              onChange={(e) => setParentCategory(e.target.value)}
            >
              <option value="">Top-level category</option>
              {categories
                .filter((c) => c._id !== editingId)
                .map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
            </Select>
            <Textarea
              id="cat-desc"
              label="Description (optional)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <label className="flex min-h-[40px] cursor-pointer items-center gap-2 text-[14px] font-semibold text-ink-900">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 accent-green-600"
              />
              Active on storefront
            </label>
            <details className="rounded-[8px] border border-line-300 bg-porcelain-100 p-3">
              <summary className="cursor-pointer text-[13px] font-semibold text-ink-900">
                SEO &amp; Search Metadata (optional)
              </summary>
              <div className="mt-3">
                <SeoMetadataFields
                  value={seo}
                  onChange={setSeo}
                  fallbackTitle={name ? `${name} — Wholesale Catalog` : ""}
                  fallbackDescription={description}
                  previewPath={`/category/${slug.trim() || "category-slug"}`}
                  baseUrl={siteSettings?.seo?.canonicalBaseUrl || "https://aarots.com"}
                  idPrefix="cat-seo"
                  compact
                />
              </div>
            </details>
            <div className="flex gap-2">
              <Button type="submit" variant="primary" fullWidth isLoading={saving}>
                {editingId ? "Update" : "Create"}
              </Button>
              {editingId ? (
                <Button type="button" variant="secondary" onClick={resetForm}>
                  Cancel
                </Button>
              ) : null}
            </div>
          </form>
        </section>

        <section className="rounded-[12px] border border-line-300 bg-surface lg:col-span-8">
          <div className="flex flex-wrap gap-2 border-b border-line-300 p-4">
            <button
              type="button"
              onClick={() => setSectorFilter("all")}
              className={[
                "min-h-[38px] rounded-[8px] border px-3 text-[13px] font-semibold cursor-pointer",
                sectorFilter === "all"
                  ? "border-green-600 bg-green-600 text-white"
                  : "border-line-300 bg-porcelain-100 text-ink-900",
              ].join(" ")}
            >
              All ({categories.length})
            </button>
            {SECTORS.map((sec) => {
              const count = categories.filter(
                (c) => resolveApiCategorySector(c) === sec.slug
              ).length;
              return (
                <button
                  key={sec.slug}
                  type="button"
                  onClick={() => setSectorFilter(sec.slug)}
                  className={[
                    "min-h-[38px] rounded-[8px] border px-3 text-[13px] font-semibold cursor-pointer",
                    sectorFilter === sec.slug
                      ? "border-green-600 bg-green-600 text-white"
                      : "border-line-300 bg-porcelain-100 text-ink-900",
                  ].join(" ")}
                >
                  {sec.label} ({count})
                </button>
              );
            })}
          </div>

          {loading ? (
            <div className="h-48 animate-skeleton bg-surface" />
          ) : filteredCategories.length === 0 ? (
            <div className="p-8 text-center text-[15px] text-slate-600">
              No categories found.
            </div>
          ) : (
            <ul className="divide-y divide-line-300">
              {filteredCategories.map((cat) => {
                const resolvedSector = resolveApiCategorySector(cat);
                const sectorLabel = getSectorLabel(resolvedSector);
                return (
                  <li
                    key={cat._id}
                    className="flex flex-wrap items-center justify-between gap-3 p-4"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[15px] font-semibold text-ink-900">
                          {cat.name}
                        </p>
                        <span className="text-[12px] text-slate-600">
                          /{cat.slug}
                        </span>
                        {sectorLabel ? (
                          <span className="rounded-[6px] border border-green-600 bg-porcelain-100 px-2 py-0.5 text-[11px] font-semibold text-green-600">
                            {sectorLabel}
                          </span>
                        ) : (
                          <span className="rounded-[6px] border border-line-300 bg-porcelain-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                            Unassigned section
                          </span>
                        )}
                        {!cat.isActive ? (
                          <span className="rounded-[6px] border border-line-300 bg-porcelain-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                            Inactive
                          </span>
                        ) : null}
                      </div>
                      {cat.description ? (
                        <p className="mt-0.5 text-[13px] text-slate-600">
                          {cat.description}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleEdit(cat)}
                        aria-label={`Edit ${cat.name}`}
                        className="flex h-[40px] w-[40px] items-center justify-center rounded-[8px] border border-line-300 text-ink-900 hover:border-green-600 cursor-pointer"
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(cat)}
                        aria-label={`Delete ${cat.name}`}
                        className="flex h-[40px] w-[40px] items-center justify-center rounded-[8px] border border-line-300 text-slate-600 hover:border-brick-600 hover:text-brick-600 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
