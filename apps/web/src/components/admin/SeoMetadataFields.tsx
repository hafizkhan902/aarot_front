"use client";

import React from "react";
import type { SeoMetadata } from "@/lib/api-types";
import { Input, Textarea } from "@/components/ui/Input";

interface SeoMetadataFieldsProps {
  value: SeoMetadata;
  onChange: (next: SeoMetadata) => void;
  fallbackTitle?: string;
  fallbackDescription?: string;
  previewPath?: string;
  baseUrl?: string;
  idPrefix?: string;
  compact?: boolean;
}

export function cleanSeoMetadataPayload(seo: SeoMetadata): SeoMetadata {
  const keywords = (seo.keywords ?? [])
    .map((k) => k.trim())
    .filter(Boolean);
  return {
    metaTitle: seo.metaTitle?.trim() ?? "",
    metaDescription: seo.metaDescription?.trim() ?? "",
    focusKeyword: seo.focusKeyword?.trim() ?? "",
    keywords,
    canonicalUrl: seo.canonicalUrl?.trim() ?? "",
    ogTitle: seo.ogTitle?.trim() ?? "",
    ogDescription: seo.ogDescription?.trim() ?? "",
    ogImage: seo.ogImage?.trim() ?? "",
    noIndex: Boolean(seo.noIndex),
    noFollow: Boolean(seo.noFollow),
  };
}

export function SeoMetadataFields({
  value,
  onChange,
  fallbackTitle = "",
  fallbackDescription = "",
  previewPath = "/",
  baseUrl = "https://aarots.com",
  idPrefix = "seo",
  compact = false,
}: SeoMetadataFieldsProps) {
  const previewTitle =
    value.metaTitle?.trim() || fallbackTitle || "Aarot Wholesale";
  const previewDesc =
    value.metaDescription?.trim() ||
    fallbackDescription ||
    "Bangladesh B2B wholesale marketplace with tiered bulk pricing.";
  const normalizedBase = baseUrl.replace(/\/+$/, "");
  const previewUrl = value.canonicalUrl?.trim()
    ? value.canonicalUrl.trim()
    : `${normalizedBase}${previewPath.startsWith("/") ? previewPath : `/${previewPath}`}`;

  const titleLen = (value.metaTitle ?? "").trim().length;
  const descLen = (value.metaDescription ?? "").trim().length;
  const keywordsString = (value.keywords ?? []).join(", ");

  const updateField = <K extends keyof SeoMetadata>(
    key: K,
    fieldValue: SeoMetadata[K]
  ) => {
    onChange({ ...value, [key]: fieldValue });
  };

  return (
    <div className="flex flex-col gap-3.5">
      {/* Live SERP Preview */}
      <div className="rounded-[10px] border border-line-300 bg-porcelain-100 p-3.5">
        <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
          Google Search Preview
        </p>
        <p className="truncate text-[12px] text-green-600">{previewUrl}</p>
        <p className="mt-0.5 truncate text-[16px] font-semibold text-ink-900">
          {previewTitle}
        </p>
        <p className="mt-1 line-clamp-2 text-[13px] leading-snug text-slate-600">
          {previewDesc}
        </p>
      </div>

      <div className={compact ? "grid grid-cols-1 gap-3" : "grid grid-cols-1 gap-3 sm:grid-cols-2"}>
        <div className={compact ? "" : "sm:col-span-2"}>
          <Input
            id={`${idPrefix}-meta-title`}
            label={`SEO Meta Title (${titleLen}/60 recommended)`}
            placeholder={fallbackTitle || "Leave empty to use item name"}
            maxLength={160}
            value={value.metaTitle ?? ""}
            onChange={(e) => updateField("metaTitle", e.target.value)}
          />
          {titleLen > 60 ? (
            <p className="mt-1 text-[12px] text-brick-600">
              Title exceeds 60 characters and may truncate in Google SERP.
            </p>
          ) : null}
        </div>

        <div className={compact ? "" : "sm:col-span-2"}>
          <Textarea
            id={`${idPrefix}-meta-desc`}
            label={`SEO Meta Description (${descLen}/160 recommended)`}
            placeholder={
              fallbackDescription || "Concise wholesale value proposition for searchers"
            }
            maxLength={320}
            value={value.metaDescription ?? ""}
            onChange={(e) => updateField("metaDescription", e.target.value)}
          />
          {descLen > 160 ? (
            <p className="mt-1 text-[12px] text-brick-600">
              Description exceeds 160 characters and may truncate in search results.
            </p>
          ) : null}
        </div>

        <Input
          id={`${idPrefix}-focus-keyword`}
          label="Focus Keyword"
          placeholder="e.g. miniket rice wholesale"
          value={value.focusKeyword ?? ""}
          onChange={(e) => updateField("focusKeyword", e.target.value)}
        />

        <Input
          id={`${idPrefix}-keywords`}
          label="Meta Keywords (comma-separated)"
          placeholder="bulk rice, dhaka wholesale"
          value={keywordsString}
          onChange={(e) =>
            updateField(
              "keywords",
              e.target.value
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean)
            )
          }
        />

        <Input
          id={`${idPrefix}-canonical`}
          label="Canonical URL Override (optional)"
          placeholder={`${normalizedBase}${previewPath}`}
          value={value.canonicalUrl ?? ""}
          onChange={(e) => updateField("canonicalUrl", e.target.value)}
        />

        <Input
          id={`${idPrefix}-og-image`}
          label="Social OG Image URL (optional)"
          placeholder="https://res.cloudinary.com/.../og.jpg"
          value={value.ogImage ?? ""}
          onChange={(e) => updateField("ogImage", e.target.value)}
        />

        <Input
          id={`${idPrefix}-og-title`}
          label="Social OG Title Override (optional)"
          value={value.ogTitle ?? ""}
          onChange={(e) => updateField("ogTitle", e.target.value)}
        />

        <Input
          id={`${idPrefix}-og-desc`}
          label="Social OG Description Override (optional)"
          value={value.ogDescription ?? ""}
          onChange={(e) => updateField("ogDescription", e.target.value)}
        />
      </div>

      <div className="flex flex-wrap gap-4 pt-1">
        <label className="flex min-h-[36px] cursor-pointer items-center gap-2 text-[13px] font-semibold text-ink-900">
          <input
            type="checkbox"
            checked={Boolean(value.noIndex)}
            onChange={(e) => updateField("noIndex", e.target.checked)}
            className="h-4 w-4 accent-green-600"
          />
          noindex (hide from search &amp; sitemap)
        </label>
        <label className="flex min-h-[36px] cursor-pointer items-center gap-2 text-[13px] font-semibold text-ink-900">
          <input
            type="checkbox"
            checked={Boolean(value.noFollow)}
            onChange={(e) => updateField("noFollow", e.target.checked)}
            className="h-4 w-4 accent-green-600"
          />
          nofollow (do not follow outbound links)
        </label>
      </div>
    </div>
  );
}
