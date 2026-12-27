"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ExternalLink,
  ImagePlus,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { useAccessToken, useIsAdmin } from "@/stores/authStore";
import { useToastStore } from "@/stores/toastStore";
import { ApiError, adminBannersApi, uploadsApi } from "@/lib/api-client";
import type { CreateBannerDto, PromotionalBanner } from "@/lib/api-types";
import { useMounted } from "@/lib/useMounted";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);

function toDateInputValue(iso?: string): string {
  if (!iso) return "";
  return iso.slice(0, 10);
}

function getBannerImages(banner: PromotionalBanner): string[] {
  if (Array.isArray(banner.images) && banner.images.length > 0) {
    return banner.images.filter(Boolean);
  }
  return banner.imageUrl ? [banner.imageUrl] : [];
}

export default function AdminBannersPage() {
  const router = useRouter();
  const hydrated = useMounted();
  const accessToken = useAccessToken();
  const isAdmin = useIsAdmin();
  const showToast = useToastStore((s) => s.showToast);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [banners, setBanners] = useState<PromotionalBanner[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [imagePublicIds, setImagePublicIds] = useState<string[]>([]);
  const [manualUrl, setManualUrl] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [ctaText, setCtaText] = useState("");
  const [sortOrder, setSortOrder] = useState("0");
  const [isActive, setIsActive] = useState(true);
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");

  useEffect(() => {
    if (!hydrated) return;
    if (!accessToken || !isAdmin) {
      router.replace("/account/login");
      return;
    }

    let cancelled = false;
    adminBannersApi
      .list(accessToken)
      .then((list) => {
        if (cancelled) return;
        setBanners(list);
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        showToast(
          err instanceof ApiError ? err.message : "Failed to load banners",
          "error"
        );
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [hydrated, accessToken, isAdmin, router, showToast]);

  if (!hydrated || !accessToken || !isAdmin) return null;

  const resetForm = () => {
    setEditingId(null);
    setTitle("");
    setSubtitle("");
    setImages([]);
    setImagePublicIds([]);
    setManualUrl("");
    setLinkUrl("");
    setCtaText("");
    setSortOrder("0");
    setIsActive(true);
    setStartsAt("");
    setEndsAt("");
  };

  const handleEdit = (banner: PromotionalBanner) => {
    setEditingId(banner._id);
    setTitle(banner.title);
    setSubtitle(banner.subtitle ?? "");
    setImages(getBannerImages(banner));
    setImagePublicIds(
      banner.imagePublicIds?.length
        ? banner.imagePublicIds
        : banner.imagePublicId
          ? [banner.imagePublicId]
          : []
    );
    setManualUrl("");
    setLinkUrl(banner.linkUrl ?? "");
    setCtaText(banner.ctaText ?? "");
    setSortOrder(String(banner.sortOrder ?? 0));
    setIsActive(banner.isActive);
    setStartsAt(toDateInputValue(banner.startsAt));
    setEndsAt(toDateInputValue(banner.endsAt));
  };

  const handleFilesUpload = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const selected = Array.from(fileList);
    if (selected.length > 10) {
      showToast("Upload up to 10 banner images at a time", "error");
      return;
    }

    for (const file of selected) {
      if (!ALLOWED_TYPES.has(file.type)) {
        showToast(
          `"${file.name}" must be JPEG, PNG, WebP, or AVIF`,
          "error"
        );
        return;
      }
      if (file.size > MAX_FILE_BYTES) {
        showToast(`"${file.name}" exceeds the 5 MB limit`, "error");
        return;
      }
    }

    setUploading(true);
    try {
      const res = await uploadsApi.uploadBannerImages(accessToken, selected);
      const uploadedUrls = res.items.map((item) => item.url);
      const uploadedIds = res.items.map((item) => item.publicId);
      setImages((prev) => Array.from(new Set([...prev, ...uploadedUrls])));
      setImagePublicIds((prev) => Array.from(new Set([...prev, ...uploadedIds])));
      showToast(
        `${res.items.length} banner ${
          res.items.length === 1 ? "image" : "images"
        } uploaded to Cloudinary`
      );
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Banner upload failed",
        "error"
      );
    } finally {
      setUploading(false);
    }
  };

  const handleAddManualUrl = () => {
    const trimmed = manualUrl.trim();
    if (!trimmed) return;
    if (!/^https?:\/\/.+/i.test(trimmed)) {
      showToast("Enter a valid http:// or https:// image URL", "error");
      return;
    }
    setImages((prev) => Array.from(new Set([...prev, trimmed])));
    setManualUrl("");
  };

  const moveSlide = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= images.length) return;
    setImages((prev) => {
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[target];
      copy[target] = temp;
      return copy;
    });
  };

  const removeSlide = (index: number) => {
    setImages((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || images.length === 0) {
      showToast(
        "Campaign title and at least one banner image are required",
        "error"
      );
      return;
    }

    const dto: CreateBannerDto = {
      title: title.trim(),
      subtitle: subtitle.trim(),
      imageUrl: images[0],
      images,
      ...(imagePublicIds.length > 0
        ? {
            imagePublicId: imagePublicIds[0],
            imagePublicIds,
          }
        : {}),
      linkUrl: linkUrl.trim(),
      ctaText: ctaText.trim(),
      placement: "home_hero",
      sortOrder: Math.max(0, Number(sortOrder) || 0),
      isActive,
      ...(startsAt ? { startsAt: `${startsAt}T00:00:00.000Z` } : {}),
      ...(endsAt ? { endsAt: `${endsAt}T23:59:59.000Z` } : {}),
    };

    setSaving(true);
    try {
      if (editingId) {
        const updated = await adminBannersApi.patch(accessToken, editingId, dto);
        setBanners((prev) =>
          prev
            .map((b) => (b._id === updated._id ? updated : b))
            .sort((a, b) => a.sortOrder - b.sortOrder)
        );
        showToast("Campaign updated and published live");
      } else {
        const created = await adminBannersApi.create(accessToken, dto);
        setBanners((prev) =>
          [created, ...prev].sort((a, b) => a.sortOrder - b.sortOrder)
        );
        showToast("Campaign banners published live");
      }
      resetForm();
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Failed to save campaign",
        "error"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (banner: PromotionalBanner) => {
    try {
      const updated = await adminBannersApi.patch(accessToken, banner._id, {
        isActive: !banner.isActive,
      });
      setBanners((prev) =>
        prev.map((b) => (b._id === updated._id ? updated : b))
      );
      showToast(
        updated.isActive
          ? `"${updated.title}" is now live in the carousel`
          : `"${updated.title}" paused`
      );
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Failed to toggle status",
        "error"
      );
    }
  };

  const handleDelete = async (banner: PromotionalBanner) => {
    if (!window.confirm(`Delete campaign "${banner.title}"?`)) return;
    try {
      await adminBannersApi.remove(accessToken, banner._id);
      setBanners((prev) => prev.filter((b) => b._id !== banner._id));
      if (editingId === banner._id) resetForm();
      showToast(`Deleted "${banner.title}"`);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Failed to delete campaign",
        "error"
      );
    }
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-5 lg:px-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[26px] text-ink-900 sm:text-[32px]">
            Promotional Banners
          </h1>
          <p className="text-[14px] text-slate-600">
            Upload single or multiple banner images per campaign to Cloudinary.
            All slides from active campaigns play in the home page carousel in
            real time.
          </p>
        </div>
        <Link
          href="/"
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[8px] border border-green-600 bg-surface px-3.5 text-[13px] font-semibold text-green-600 hover:bg-porcelain-100"
        >
          Preview Carousel
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Campaign Multi-Banner Upload & Editor Form */}
        <section className="h-fit rounded-[12px] border border-line-300 bg-surface p-5 lg:col-span-5">
          <h2 className="text-[18px] text-ink-900">
            {editingId ? "Edit campaign banners" : "New promotional campaign"}
          </h2>

          <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3.5">
            {/* Multi-Image Cloudinary Uploader */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <p className="text-[13px] font-semibold text-ink-900">
                  Campaign Banner Slides ({images.length})
                </p>
                <span className="text-[11px] text-slate-600">
                  Recommended 1600×640
                </span>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,image/avif"
                className="hidden"
                onChange={(e) => {
                  handleFilesUpload(e.target.files);
                  e.target.value = "";
                }}
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="flex w-full flex-col items-center justify-center gap-1.5 rounded-[10px] border border-dashed border-line-300 bg-porcelain-100 px-4 py-5 text-center transition-colors hover:border-green-600 cursor-pointer"
              >
                {uploading ? (
                  <Loader2
                    className="h-6 w-6 animate-spin text-green-600"
                    aria-hidden="true"
                  />
                ) : (
                  <UploadCloud
                    className="h-6 w-6 text-green-600"
                    aria-hidden="true"
                  />
                )}
                <span className="text-[13px] font-semibold text-ink-900">
                  {uploading
                    ? "Uploading banner slides to Cloudinary..."
                    : "Upload one or multiple banner images"}
                </span>
                <span className="text-[11px] text-slate-600">
                  Select multiple files at once · JPEG, PNG, WebP, AVIF · max 5 MB each
                </span>
              </button>

              {images.length > 0 ? (
                <div className="mt-3 grid grid-cols-2 gap-2.5">
                  {images.map((url, idx) => (
                    <div
                      key={`${url}-${idx}`}
                      className="overflow-hidden rounded-[8px] border border-line-300 bg-porcelain-100"
                    >
                      <div className="relative aspect-[16/7] w-full overflow-hidden bg-surface">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={url}
                          alt={`Slide ${idx + 1}`}
                          className="h-full w-full object-cover"
                        />
                        <span className="absolute left-1.5 top-1.5 rounded-[4px] bg-ink-900/80 px-1.5 py-0.5 text-[10px] font-bold text-white">
                          Slide {idx + 1}
                        </span>
                      </div>
                      <div className="flex items-center justify-between border-t border-line-300 bg-surface px-1.5 py-1">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => moveSlide(idx, -1)}
                            disabled={idx === 0}
                            aria-label="Move slide left"
                            className="inline-flex h-6 w-6 items-center justify-center rounded-[4px] border border-line-300 text-ink-900 disabled:opacity-40 cursor-pointer"
                          >
                            <ArrowLeft className="h-3 w-3" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveSlide(idx, 1)}
                            disabled={idx === images.length - 1}
                            aria-label="Move slide right"
                            className="inline-flex h-6 w-6 items-center justify-center rounded-[4px] border border-line-300 text-ink-900 disabled:opacity-40 cursor-pointer"
                          >
                            <ArrowRight className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeSlide(idx)}
                          aria-label={`Remove slide ${idx + 1}`}
                          className="inline-flex h-6 w-6 items-center justify-center rounded-[4px] text-brick-600 hover:bg-brick-600/10 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="flex items-end gap-2">
              <div className="flex-1">
                <Input
                  id="banner-manual-url"
                  label="Or add slide by URL"
                  placeholder="https://res.cloudinary.com/..."
                  value={manualUrl}
                  onChange={(e) => setManualUrl(e.target.value)}
                />
              </div>
              <Button
                type="button"
                variant="secondary"
                onClick={handleAddManualUrl}
              >
                Add URL
              </Button>
            </div>

            <Input
              id="banner-title"
              label="Campaign Title"
              placeholder="e.g. Ramadan Wholesale Grain & Oil Deals"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />

            <Input
              id="banner-subtitle"
              label="Subtitle (optional)"
              placeholder="e.g. Tiered pallet discounts up to 15% on orders above MOQ"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
            />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                id="banner-link"
                label="Click Destination (optional)"
                placeholder="/sector/khaddo"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
              />
              <Input
                id="banner-cta"
                label="Button Text (optional)"
                placeholder="Shop Now"
                value={ctaText}
                onChange={(e) => setCtaText(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap gap-1.5 text-[11px]">
              {[
                { label: "খাদ্য", href: "/sector/khaddo" },
                { label: "বস্ত্র", href: "/sector/bostro" },
                { label: "বাসস্থান", href: "/sector/basosthan" },
                { label: "All Products", href: "/category/all" },
              ].map((preset) => (
                <button
                  key={preset.href}
                  type="button"
                  onClick={() => setLinkUrl(preset.href)}
                  className="rounded-[6px] border border-line-300 bg-porcelain-100 px-2 py-1 font-semibold text-ink-900 hover:border-green-600 hover:text-green-600 cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Input
                id="banner-sort"
                label="Sort Order"
                type="number"
                min={0}
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
              />
              <Input
                id="banner-starts"
                label="Start Date"
                type="date"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
              />
              <Input
                id="banner-ends"
                label="End Date"
                type="date"
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
              />
            </div>

            <label className="flex min-h-[40px] cursor-pointer items-center gap-2 text-[14px] font-semibold text-ink-900">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 accent-green-600"
              />
              Active in home page carousel
            </label>

            <div className="flex gap-2 pt-1">
              <Button
                type="submit"
                variant="primary"
                fullWidth
                isLoading={saving}
                disabled={uploading}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                {editingId ? "Update Campaign" : "Publish Campaign"}
              </Button>
              {editingId ? (
                <Button type="button" variant="secondary" onClick={resetForm}>
                  Cancel
                </Button>
              ) : null}
            </div>
          </form>
        </section>

        {/* Live Campaigns & Multi-Slide Previews */}
        <section className="rounded-[12px] border border-line-300 bg-surface p-5 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-line-300 pb-3">
            <h2 className="text-[18px] text-ink-900">
              Promotional Campaigns ({banners.length})
            </h2>
            <span className="text-[12px] font-semibold text-slate-600">
              Slides rotate in Home Carousel
            </span>
          </div>

          {loading ? (
            <div className="mt-4 h-48 animate-skeleton rounded-[10px] bg-porcelain-100" />
          ) : banners.length === 0 ? (
            <div className="mt-4 flex flex-col items-center justify-center rounded-[10px] border border-line-300 bg-porcelain-100 px-6 py-12 text-center">
              <ImagePlus
                className="h-9 w-9 text-slate-600"
                aria-hidden="true"
              />
              <p className="mt-2.5 text-[15px] font-semibold text-ink-900">
                No promotional campaigns uploaded yet
              </p>
              <p className="mt-1 max-w-[380px] text-[13px] text-slate-600">
                Upload one or multiple banner images for a campaign on the left
                to display them in the home page carousel.
              </p>
            </div>
          ) : (
            <div className="mt-4 flex flex-col gap-3">
              {banners.map((banner) => {
                const slides = getBannerImages(banner);
                return (
                  <article
                    key={banner._id}
                    className="flex flex-col gap-3 rounded-[10px] border border-line-300 bg-porcelain-100 p-3.5"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                      <div className="relative aspect-[16/7] w-full shrink-0 overflow-hidden rounded-[8px] border border-line-300 bg-surface sm:w-[190px]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={slides[0] || banner.imageUrl}
                          alt={banner.title}
                          className="h-full w-full object-cover"
                        />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-[6px] border px-2 py-0.5 text-[11px] font-semibold ${
                              banner.isActive
                                ? "border-green-600 bg-green-600/10 text-green-600"
                                : "border-line-300 bg-surface text-slate-600"
                            }`}
                          >
                            {banner.isActive ? "LIVE" : "PAUSED"}
                          </span>
                          <span className="rounded-[6px] border border-line-300 bg-surface px-2 py-0.5 text-[11px] font-semibold text-ink-900">
                            {slides.length}{" "}
                            {slides.length === 1 ? "slide" : "slides"}
                          </span>
                          <span className="text-[11px] font-semibold text-slate-600">
                            Order #{banner.sortOrder}
                          </span>
                        </div>

                        <h3 className="mt-1 truncate text-[16px] text-ink-900">
                          {banner.title}
                        </h3>
                        {banner.subtitle ? (
                          <p className="line-clamp-1 text-[12px] text-slate-600">
                            {banner.subtitle}
                          </p>
                        ) : null}
                        {banner.linkUrl ? (
                          <p className="mt-1 inline-flex items-center gap-1 text-[12px] font-semibold text-green-600">
                            <ArrowUpRight
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            {banner.linkUrl}
                            {banner.ctaText ? ` · "${banner.ctaText}"` : ""}
                          </p>
                        ) : null}
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-1.5 sm:flex-col sm:items-end">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(banner)}
                          className="min-h-[34px] rounded-[8px] border border-line-300 bg-surface px-3 text-[12px] font-semibold text-ink-900 hover:border-green-600 hover:text-green-600 cursor-pointer"
                        >
                          {banner.isActive ? "Pause" : "Publish"}
                        </button>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleEdit(banner)}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-[8px] border border-line-300 bg-surface px-2.5 text-[12px] font-semibold text-ink-900 hover:border-green-600 hover:text-green-600 cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(banner)}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-[8px] border border-brick-600/30 bg-surface px-2.5 text-[12px] font-semibold text-brick-600 hover:bg-brick-600/10 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>

                    {slides.length > 1 ? (
                      <div className="flex gap-2 overflow-x-auto border-t border-line-300 pt-2.5 no-scrollbar">
                        {slides.map((url, idx) => (
                          <div
                            key={`${banner._id}-slide-${idx}`}
                            className="relative aspect-[16/7] h-12 shrink-0 overflow-hidden rounded-[6px] border border-line-300 bg-surface"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={url}
                              alt={`${banner.title} slide ${idx + 1}`}
                              className="h-full w-full object-cover"
                            />
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
