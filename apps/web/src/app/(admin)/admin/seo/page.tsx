"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ExternalLink,
  FileCode2,
  Globe,
  Link2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { useAccessToken, useIsAdmin } from "@/stores/authStore";
import { useAppDataStore } from "@/stores/appDataStore";
import { useSiteSettingsStore } from "@/stores/siteSettingsStore";
import { useToastStore } from "@/stores/toastStore";
import {
  ApiError,
  adminSeoApi,
  adminSettingsApi,
  uploadsApi,
} from "@/lib/api-client";
import type {
  GlobalSeoSettings,
  SeoAuditOverview,
  SeoEntityAuditItem,
  SeoMetadata,
  SeoRedirect,
  SiteSettings,
} from "@/lib/api-types";
import { useMounted } from "@/lib/useMounted";
import { Button } from "@/components/ui/Button";
import { Input, Select, Textarea } from "@/components/ui/Input";
import {
  cleanSeoMetadataPayload,
  SeoMetadataFields,
} from "@/components/admin/SeoMetadataFields";

type SeoTab = "audit" | "global" | "tracking" | "indexing" | "redirects";

const DEFAULT_ROBOTS_DISALLOW = [
  "/account",
  "/admin",
  "/seller",
  "/cart",
  "/checkout",
  "/order-confirmation",
  "/order-lookup",
];

function scoreToneClass(score: number) {
  if (score >= 80) return "border-green-600 bg-green-600/10 text-green-600";
  if (score >= 55) return "border-line-300 bg-porcelain-100 text-ink-900";
  return "border-brick-600 bg-brick-600/10 text-brick-600";
}

export default function AdminSeoPage() {
  const router = useRouter();
  const hydrated = useMounted();
  const accessToken = useAccessToken();
  const isAdmin = useIsAdmin();
  const setGlobalSettings = useSiteSettingsStore((s) => s.setSettings);
  const fetchCatalog = useAppDataStore((s) => s.fetchCatalog);
  const showToast = useToastStore((s) => s.showToast);

  const [tab, setTab] = useState<SeoTab>("audit");
  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [overview, setOverview] = useState<SeoAuditOverview | null>(null);
  const [redirects, setRedirects] = useState<SeoRedirect[]>([]);
  const [siteSettings, setSiteSettings] = useState<SiteSettings | null>(null);

  // Global SEO Settings state
  const [canonicalBaseUrl, setCanonicalBaseUrl] = useState("https://aarots.com");
  const [defaultMetaTitle, setDefaultMetaTitle] = useState("");
  const [titleTemplate, setTitleTemplate] = useState("%s | Aarot");
  const [defaultMetaDescription, setDefaultMetaDescription] = useState("");
  const [defaultKeywordsText, setDefaultKeywordsText] = useState("");
  const [defaultOgImage, setDefaultOgImage] = useState("");
  const [twitterCard, setTwitterCard] = useState<"summary" | "summary_large_image">(
    "summary_large_image"
  );
  const [twitterHandle, setTwitterHandle] = useState("");

  // Verification & Analytics
  const [googleSiteVerification, setGoogleSiteVerification] = useState("");
  const [bingSiteVerification, setBingSiteVerification] = useState("");
  const [yandexSiteVerification, setYandexSiteVerification] = useState("");
  const [pinterestVerification, setPinterestVerification] = useState("");
  const [googleAnalyticsId, setGoogleAnalyticsId] = useState("");
  const [googleTagManagerId, setGoogleTagManagerId] = useState("");
  const [facebookPixelId, setFacebookPixelId] = useState("");

  // Schema, Robots & Sitemap
  const [robotsDisallowText, setRobotsDisallowText] = useState(
    DEFAULT_ROBOTS_DISALLOW.join("\n")
  );
  const [robotsCustomRules, setRobotsCustomRules] = useState("");
  const [sitemapEnabled, setSitemapEnabled] = useState(true);
  const [sitemapIncludeCategories, setSitemapIncludeCategories] = useState(true);
  const [sitemapIncludeProducts, setSitemapIncludeProducts] = useState(true);
  const [organizationName, setOrganizationName] = useState("");
  const [organizationType, setOrganizationType] = useState("WholesaleStore");
  const [organizationLogo, setOrganizationLogo] = useState("");
  const [organizationSameAsText, setOrganizationSameAsText] = useState("");
  const [headCustomJsonLd, setHeadCustomJsonLd] = useState("");

  // Audit filters + Quick Entity SEO Editor
  const [auditKindFilter, setAuditKindFilter] = useState<"all" | "product" | "category">("all");
  const [issuesOnly, setIssuesOnly] = useState(false);
  const [auditSearch, setAuditSearch] = useState("");
  const [editingEntity, setEditingEntity] = useState<SeoEntityAuditItem | null>(null);
  const [entitySeoDraft, setEntitySeoDraft] = useState<SeoMetadata>({});
  const [savingEntitySeo, setSavingEntitySeo] = useState(false);

  // Redirect form
  const [newFromPath, setNewFromPath] = useState("");
  const [newToUrl, setNewToUrl] = useState("");
  const [newStatusCode, setNewStatusCode] = useState<301 | 302 | 307 | 308>(301);
  const [newNote, setNewNote] = useState("");
  const [creatingRedirect, setCreatingRedirect] = useState(false);

  // Upload refs for OG / Logo
  const ogFileInputRef = useRef<HTMLInputElement>(null);
  const logoFileInputRef = useRef<HTMLInputElement>(null);
  const [uploadingAsset, setUploadingAsset] = useState<"og" | "logo" | null>(null);

  const hydrateSeoForm = useCallback((settings: SiteSettings) => {
    setSiteSettings(settings);
    const seo = settings.seo ?? {};
    setCanonicalBaseUrl(seo.canonicalBaseUrl || "https://aarots.com");
    setDefaultMetaTitle(seo.defaultMetaTitle ?? "");
    setTitleTemplate(seo.titleTemplate || `%s | ${settings.siteName || "Aarot"}`);
    setDefaultMetaDescription(seo.defaultMetaDescription ?? "");
    setDefaultKeywordsText((seo.defaultKeywords ?? []).join(", "));
    setDefaultOgImage(seo.defaultOgImage ?? "");
    setTwitterCard(seo.twitterCard ?? "summary_large_image");
    setTwitterHandle(seo.twitterHandle ?? "");
    setGoogleSiteVerification(seo.googleSiteVerification ?? "");
    setBingSiteVerification(seo.bingSiteVerification ?? "");
    setYandexSiteVerification(seo.yandexSiteVerification ?? "");
    setPinterestVerification(seo.pinterestVerification ?? "");
    setGoogleAnalyticsId(seo.googleAnalyticsId ?? "");
    setGoogleTagManagerId(seo.googleTagManagerId ?? "");
    setFacebookPixelId(seo.facebookPixelId ?? "");
    setRobotsDisallowText(
      (seo.robotsDisallowPaths && seo.robotsDisallowPaths.length > 0
        ? seo.robotsDisallowPaths
        : DEFAULT_ROBOTS_DISALLOW
      ).join("\n")
    );
    setRobotsCustomRules(seo.robotsCustomRules ?? "");
    setSitemapEnabled(seo.sitemapEnabled !== false);
    setSitemapIncludeCategories(seo.sitemapIncludeCategories !== false);
    setSitemapIncludeProducts(seo.sitemapIncludeProducts !== false);
    setOrganizationName(seo.organizationName || settings.siteName || "Aarot");
    setOrganizationType(seo.organizationType || "WholesaleStore");
    setOrganizationLogo(seo.organizationLogo || settings.logoUrl || "");
    setOrganizationSameAsText((seo.organizationSameAs ?? []).join("\n"));
    setHeadCustomJsonLd(seo.headCustomJsonLd ?? "");
  }, []);

  const loadAll = useCallback(async () => {
    if (!accessToken || !isAdmin) return;
    setLoading(true);
    try {
      const [settingsRes, overviewRes, redirectsRes] = await Promise.all([
        adminSettingsApi.get(accessToken),
        adminSeoApi.getOverview(accessToken),
        adminSeoApi.listRedirects(accessToken),
      ]);
      hydrateSeoForm(settingsRes);
      setOverview(overviewRes);
      setRedirects(redirectsRes);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Failed to load SEO workspace",
        "error"
      );
    } finally {
      setLoading(false);
    }
  }, [accessToken, isAdmin, hydrateSeoForm, showToast]);

  useEffect(() => {
    if (!hydrated) return;
    if (!accessToken || !isAdmin) {
      router.replace("/account/login");
      return;
    }
    loadAll();
  }, [hydrated, accessToken, isAdmin, router, loadAll]);

  const auditItems = useMemo(() => {
    if (!overview) return [];
    const combined =
      auditKindFilter === "product"
        ? overview.products
        : auditKindFilter === "category"
          ? overview.categories
          : [...overview.categories, ...overview.products];
    const q = auditSearch.trim().toLowerCase();
    return combined.filter((item) => {
      if (issuesOnly && item.issues.length === 0) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.slug.toLowerCase().includes(q) ||
        (item.sku ?? "").toLowerCase().includes(q)
      );
    });
  }, [overview, auditKindFilter, issuesOnly, auditSearch]);

  const generatedRobotsPreview = useMemo(() => {
    const base = (canonicalBaseUrl || "https://aarots.com").trim().replace(/\/+$/, "");
    const disallows = robotsDisallowText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    const lines = ["User-agent: *", "Allow: /", ...disallows.map((d) => `Disallow: ${d}`)];
    if (robotsCustomRules.trim()) {
      lines.push("", robotsCustomRules.trim());
    }
    if (sitemapEnabled) {
      lines.push("", `Sitemap: ${base}/sitemap.xml`);
    }
    return lines.join("\n");
  }, [canonicalBaseUrl, robotsDisallowText, robotsCustomRules, sitemapEnabled]);

  if (!hydrated || !accessToken || !isAdmin) return null;

  const handleSaveGlobalSeo = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (headCustomJsonLd.trim()) {
      try {
        JSON.parse(headCustomJsonLd.trim());
      } catch {
        showToast("Custom JSON-LD must be valid JSON", "error");
        return;
      }
    }

    const seoPayload: GlobalSeoSettings = {
      canonicalBaseUrl: canonicalBaseUrl.trim().replace(/\/+$/, "") || "https://aarots.com",
      defaultMetaTitle: defaultMetaTitle.trim(),
      titleTemplate: titleTemplate.trim() || "%s | Aarot",
      defaultMetaDescription: defaultMetaDescription.trim(),
      defaultKeywords: defaultKeywordsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      defaultOgImage: defaultOgImage.trim(),
      twitterCard,
      twitterHandle: twitterHandle.trim(),
      googleSiteVerification: googleSiteVerification.trim(),
      bingSiteVerification: bingSiteVerification.trim(),
      yandexSiteVerification: yandexSiteVerification.trim(),
      pinterestVerification: pinterestVerification.trim(),
      googleAnalyticsId: googleAnalyticsId.trim(),
      googleTagManagerId: googleTagManagerId.trim(),
      facebookPixelId: facebookPixelId.trim(),
      robotsDisallowPaths: robotsDisallowText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
      robotsCustomRules: robotsCustomRules.trim(),
      sitemapEnabled,
      sitemapIncludeCategories,
      sitemapIncludeProducts,
      organizationName: organizationName.trim(),
      organizationType: organizationType.trim() || "WholesaleStore",
      organizationLogo: organizationLogo.trim(),
      organizationSameAs: organizationSameAsText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
      headCustomJsonLd: headCustomJsonLd.trim(),
    };

    setSavingSettings(true);
    try {
      const updated = await adminSettingsApi.patch(accessToken, {
        seo: seoPayload,
      });
      setGlobalSettings(updated);
      hydrateSeoForm(updated);
      const nextOverview = await adminSeoApi.getOverview(accessToken);
      setOverview(nextOverview);
      showToast("SEO settings saved and synced");
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Failed to save SEO settings",
        "error"
      );
    } finally {
      setSavingSettings(false);
    }
  };

  const handleAssetUpload = async (
    target: "og" | "logo",
    files: FileList | null
  ) => {
    const file = files?.[0];
    if (!file || !accessToken) return;
    setUploadingAsset(target);
    try {
      const uploaded = await uploadsApi.uploadProductImage(accessToken, file);
      if (target === "og") {
        setDefaultOgImage(uploaded.url);
      } else {
        setOrganizationLogo(uploaded.url);
      }
      showToast("Image uploaded to Cloudinary");
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Image upload failed",
        "error"
      );
    } finally {
      setUploadingAsset(null);
    }
  };

  const handleOpenEntityEditor = (item: SeoEntityAuditItem) => {
    setEditingEntity(item);
    setEntitySeoDraft({ ...item.seo });
  };

  const handleSaveEntitySeo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEntity) return;
    setSavingEntitySeo(true);
    try {
      const payload = cleanSeoMetadataPayload(entitySeoDraft);
      if (editingEntity.kind === "product") {
        await adminSeoApi.updateProductSeo(accessToken, editingEntity._id, payload);
      } else {
        await adminSeoApi.updateCategorySeo(accessToken, editingEntity._id, payload);
      }
      const nextOverview = await adminSeoApi.getOverview(accessToken);
      setOverview(nextOverview);
      fetchCatalog(true);
      setEditingEntity(null);
      showToast(`Updated SEO for "${editingEntity.name}"`);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Failed to update SEO metadata",
        "error"
      );
    } finally {
      setSavingEntitySeo(false);
    }
  };

  const handleCreateRedirect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFromPath.trim() || !newToUrl.trim()) return;
    setCreatingRedirect(true);
    try {
      const created = await adminSeoApi.createRedirect(accessToken, {
        fromPath: newFromPath.trim(),
        toUrl: newToUrl.trim(),
        statusCode: newStatusCode,
        isActive: true,
        ...(newNote.trim() ? { note: newNote.trim() } : {}),
      });
      setRedirects((prev) => [created, ...prev]);
      setNewFromPath("");
      setNewToUrl("");
      setNewNote("");
      showToast(`Redirect ${created.fromPath} added`);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Failed to create redirect",
        "error"
      );
    } finally {
      setCreatingRedirect(false);
    }
  };

  const handleToggleRedirect = async (redir: SeoRedirect) => {
    try {
      const updated = await adminSeoApi.updateRedirect(accessToken, redir._id, {
        isActive: !redir.isActive,
      });
      setRedirects((prev) => prev.map((r) => (r._id === redir._id ? updated : r)));
      showToast(
        updated.isActive ? "Redirect enabled" : "Redirect paused"
      );
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Failed to update redirect",
        "error"
      );
    }
  };

  const handleDeleteRedirect = async (redir: SeoRedirect) => {
    if (!window.confirm(`Delete redirect from "${redir.fromPath}"?`)) return;
    try {
      await adminSeoApi.deleteRedirect(accessToken, redir._id);
      setRedirects((prev) => prev.filter((r) => r._id !== redir._id));
      showToast("Redirect removed");
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Failed to delete redirect",
        "error"
      );
    }
  };

  const normalizedBase = (canonicalBaseUrl || "https://aarots.com")
    .trim()
    .replace(/\/+$/, "");

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-5 lg:px-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[26px] text-ink-900 sm:text-[32px]">
            SEO Control Center
          </h1>
          <p className="mt-0.5 text-[14px] text-slate-600">
            Manage meta tags, Open Graph previews, Google/Bing verification, GA4/GTM/Pixel,
            Schema.org JSON-LD, robots.txt, sitemap.xml, redirects, and live SEO audits for{" "}
            <strong className="text-ink-900">{normalizedBase}</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/robots.txt"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[8px] border border-line-300 bg-surface px-3 text-[13px] font-semibold text-ink-900 hover:bg-porcelain-100"
          >
            robots.txt
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
          <a
            href="/sitemap.xml"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[8px] border border-line-300 bg-surface px-3 text-[13px] font-semibold text-ink-900 hover:bg-porcelain-100"
          >
            sitemap.xml
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={loadAll}
            disabled={loading}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Refresh Audit
          </Button>
        </div>
      </div>

      {/* KPI Strip */}
      {overview ? (
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded-[12px] border border-line-300 bg-surface p-4">
            <p className="text-[12px] font-semibold text-slate-600">Overall Score</p>
            <p className="mt-1 font-price text-[24px] font-extrabold text-ink-900">
              {overview.overallScore}/100
            </p>
          </div>
          <div className="rounded-[12px] border border-line-300 bg-surface p-4">
            <p className="text-[12px] font-semibold text-slate-600">Global Config</p>
            <p className="mt-1 font-price text-[24px] font-extrabold text-green-600">
              {overview.globalScore}%
            </p>
          </div>
          <div className="rounded-[12px] border border-line-300 bg-surface p-4">
            <p className="text-[12px] font-semibold text-slate-600">Catalog Avg</p>
            <p className="mt-1 font-price text-[24px] font-extrabold text-ink-900">
              {overview.entityAvgScore}/100
            </p>
          </div>
          <div className="rounded-[12px] border border-line-300 bg-surface p-4">
            <p className="text-[12px] font-semibold text-slate-600">Errors</p>
            <p className="mt-1 font-price text-[24px] font-extrabold text-brick-600">
              {overview.summary.errorCount}
            </p>
          </div>
          <div className="rounded-[12px] border border-line-300 bg-surface p-4">
            <p className="text-[12px] font-semibold text-slate-600">Warnings</p>
            <p className="mt-1 font-price text-[24px] font-extrabold text-ink-900">
              {overview.summary.warningCount}
            </p>
          </div>
          <div className="rounded-[12px] border border-line-300 bg-surface p-4">
            <p className="text-[12px] font-semibold text-slate-600">Active Redirects</p>
            <p className="mt-1 font-price text-[24px] font-extrabold text-green-600">
              {overview.summary.activeRedirectsCount}
            </p>
          </div>
        </div>
      ) : null}

      {/* Section Tabs */}
      <div
        role="tablist"
        aria-label="SEO tool sections"
        className="mt-6 flex flex-wrap gap-2 border-b border-line-300 pb-3"
      >
        {(
          [
            { id: "audit", label: "Audit & Catalog SEO", icon: Search },
            { id: "global", label: "Global Meta & Preview", icon: Globe },
            { id: "tracking", label: "Verification & Analytics", icon: BarChart3 },
            { id: "indexing", label: "Schema, Robots & Sitemap", icon: FileCode2 },
            { id: "redirects", label: `Redirects (${redirects.length})`, icon: Link2 },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={[
                "inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-[8px] border px-3.5 text-[13px] font-semibold transition-colors",
                active
                  ? "border-green-600 bg-green-600 text-white"
                  : "border-line-300 bg-surface text-ink-900 hover:bg-porcelain-100",
              ].join(" ")}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {item.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="mt-6 h-64 animate-skeleton rounded-[12px] border border-line-300 bg-surface" />
      ) : null}

      {/* TAB 1: AUDIT & CATALOG ENTITIES */}
      {!loading && tab === "audit" && overview ? (
        <div className="mt-6 flex flex-col gap-6">
          {/* Global Checklist & Duplicates */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <section className="rounded-[12px] border border-line-300 bg-surface p-5 lg:col-span-7">
              <h2 className="text-[18px] text-ink-900">Global SEO Health Checks</h2>
              <div className="mt-3 divide-y divide-line-300">
                {overview.globalChecks.map((check) => (
                  <div
                    key={check.key}
                    className="flex items-start justify-between gap-3 py-2.5 text-[13px]"
                  >
                    <div className="flex items-start gap-2.5">
                      {check.passed ? (
                        <CheckCircle2
                          className="mt-0.5 h-4 w-4 shrink-0 text-green-600"
                          aria-hidden="true"
                        />
                      ) : (
                        <AlertTriangle
                          className={`mt-0.5 h-4 w-4 shrink-0 ${
                            check.severity === "error"
                              ? "text-brick-600"
                              : "text-slate-600"
                          }`}
                          aria-hidden="true"
                        />
                      )}
                      <div>
                        <p className="font-semibold text-ink-900">{check.label}</p>
                        <p className="text-[12px] text-slate-600">{check.detail}</p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-[6px] border px-2 py-0.5 text-[11px] font-semibold ${
                        check.passed
                          ? "border-green-600 bg-green-600/10 text-green-600"
                          : check.severity === "error"
                            ? "border-brick-600 bg-brick-600/10 text-brick-600"
                            : "border-line-300 bg-porcelain-100 text-slate-600"
                      }`}
                    >
                      {check.passed ? "PASS" : check.severity.toUpperCase()}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-[12px] border border-line-300 bg-surface p-5 lg:col-span-5">
              <h2 className="text-[18px] text-ink-900">Duplicate Meta Detector</h2>
              <p className="mt-1 text-[13px] text-slate-600">
                Flags products or categories sharing identical custom meta titles or descriptions.
              </p>
              {overview.duplicates.length === 0 ? (
                <div className="mt-4 rounded-[8px] border border-line-300 bg-porcelain-100 p-4 text-[13px] text-green-600">
                  No duplicate custom meta titles or descriptions found.
                </div>
              ) : (
                <div className="mt-3 flex max-h-[320px] flex-col gap-2.5 overflow-y-auto">
                  {overview.duplicates.map((dup, idx) => (
                    <div
                      key={`${dup.field}-${idx}`}
                      className="rounded-[8px] border border-brick-600/40 bg-brick-600/5 p-3 text-[12px]"
                    >
                      <p className="font-semibold text-brick-600">
                        Duplicate {dup.field}: &ldquo;{dup.value}&rdquo;
                      </p>
                      <ul className="mt-1 list-inside list-disc text-ink-900">
                        {dup.targets.map((t) => (
                          <li key={t._id}>
                            [{t.kind}] {t.name} (<code>/{t.slug}</code>)
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Per-Product & Per-Category Audit Table */}
          <section className="rounded-[12px] border border-line-300 bg-surface p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[18px] text-ink-900">
                  Catalog Page SEO Audit ({auditItems.length})
                </h2>
                <p className="text-[13px] text-slate-600">
                  Click &ldquo;Edit SEO&rdquo; on any product or category to edit metadata inline.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="search"
                  placeholder="Filter by name, slug, SKU..."
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  className="min-h-[38px] rounded-[8px] border border-line-300 bg-surface px-3 text-[13px] text-ink-900 focus:border-green-600 focus:outline-none"
                />
                <select
                  aria-label="Filter catalog entity type"
                  value={auditKindFilter}
                  onChange={(e) =>
                    setAuditKindFilter(
                      e.target.value as "all" | "product" | "category"
                    )
                  }
                  className="min-h-[38px] rounded-[8px] border border-line-300 bg-surface px-3 text-[13px] font-semibold text-ink-900"
                >
                  <option value="all">All Pages</option>
                  <option value="product">Products Only</option>
                  <option value="category">Categories Only</option>
                </select>
                <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-[8px] border border-line-300 bg-porcelain-100 px-3 text-[13px] font-semibold text-ink-900">
                  <input
                    type="checkbox"
                    checked={issuesOnly}
                    onChange={(e) => setIssuesOnly(e.target.checked)}
                    className="h-4 w-4 accent-green-600"
                  />
                  Issues only
                </label>
              </div>
            </div>

            {auditItems.length === 0 ? (
              <div className="mt-4 rounded-[8px] border border-line-300 bg-porcelain-100 p-6 text-center text-[14px] text-slate-600">
                No matching products or categories found.
              </div>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full border-collapse text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-line-300 text-[12px] text-slate-600">
                      <th className="py-2.5 pr-3">Page</th>
                      <th className="px-3 py-2.5">Type</th>
                      <th className="px-3 py-2.5">Score</th>
                      <th className="px-3 py-2.5">Meta Title / Focus</th>
                      <th className="px-3 py-2.5">Issues</th>
                      <th className="py-2.5 pl-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-300">
                    {auditItems.map((item) => (
                      <tr key={`${item.kind}-${item._id}`} className="align-top">
                        <td className="py-3 pr-3">
                          <p className="font-semibold text-ink-900">{item.name}</p>
                          <p className="text-[12px] text-slate-600">
                            /{item.kind === "product" ? "product" : "category"}/{item.slug}
                            {item.sku ? ` · ${item.sku}` : ""}
                          </p>
                        </td>
                        <td className="px-3 py-3">
                          <span className="inline-block rounded-[6px] border border-line-300 bg-porcelain-100 px-2 py-0.5 text-[11px] font-semibold uppercase text-ink-900">
                            {item.kind}
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={`inline-block rounded-[6px] border px-2 py-0.5 text-[12px] font-semibold ${scoreToneClass(
                              item.score
                            )}`}
                          >
                            {item.score}/100
                          </span>
                        </td>
                        <td className="max-w-[260px] px-3 py-3">
                          <p className="truncate font-semibold text-ink-900">
                            {item.seo.metaTitle || (
                              <span className="text-slate-600">
                                {item.fallbackTitle} (fallback)
                              </span>
                            )}
                          </p>
                          {item.seo.focusKeyword ? (
                            <p className="mt-0.5 text-[11px] text-green-600">
                              Keyword: {item.seo.focusKeyword}
                            </p>
                          ) : null}
                        </td>
                        <td className="max-w-[300px] px-3 py-3">
                          {item.issues.length === 0 ? (
                            <span className="text-[12px] font-semibold text-green-600">
                              All checks passing
                            </span>
                          ) : (
                            <ul className="flex flex-col gap-1 text-[12px]">
                              {item.issues.slice(0, 3).map((issue) => (
                                <li
                                  key={issue.code}
                                  className={
                                    issue.severity === "error"
                                      ? "font-semibold text-brick-600"
                                      : "text-slate-600"
                                  }
                                >
                                  • {issue.message}
                                </li>
                              ))}
                              {item.issues.length > 3 ? (
                                <li className="text-[11px] text-slate-600">
                                  +{item.issues.length - 3} more
                                </li>
                              ) : null}
                            </ul>
                          )}
                        </td>
                        <td className="py-3 pl-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenEntityEditor(item)}
                              className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-[8px] border border-green-600 bg-surface px-2.5 text-[12px] font-semibold text-green-600 hover:bg-porcelain-100"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              Edit SEO
                            </button>
                            <Link
                              href={
                                item.kind === "product"
                                  ? `/admin/products/${item._id}`
                                  : "/admin/categories"
                              }
                              className="inline-flex min-h-[34px] items-center rounded-[8px] border border-line-300 px-2.5 text-[12px] font-semibold text-ink-900 hover:bg-porcelain-100"
                            >
                              Open
                            </Link>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      ) : null}

      {/* TAB 2: GLOBAL META & PREVIEW */}
      {!loading && tab === "global" ? (
        <form
          onSubmit={handleSaveGlobalSeo}
          className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12"
        >
          <section className="flex flex-col gap-4 rounded-[12px] border border-line-300 bg-surface p-5 lg:col-span-7">
            <h2 className="text-[18px] text-ink-900">
              Domain, Meta Defaults &amp; Social Cards
            </h2>
            <Input
              id="seo-canonical-base"
              label="Canonical Base Domain URL"
              placeholder="https://aarots.com"
              value={canonicalBaseUrl}
              onChange={(e) => setCanonicalBaseUrl(e.target.value)}
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                id="seo-default-title"
                label="Default / Homepage Meta Title"
                placeholder="Aarot — Bangladesh Wholesale Marketplace"
                maxLength={160}
                value={defaultMetaTitle}
                onChange={(e) => setDefaultMetaTitle(e.target.value)}
              />
              <Input
                id="seo-title-template"
                label="Page Title Template (%s = page title)"
                placeholder="%s | Aarot"
                maxLength={80}
                value={titleTemplate}
                onChange={(e) => setTitleTemplate(e.target.value)}
              />
            </div>
            <Textarea
              id="seo-default-desc"
              label={`Default Meta Description (${defaultMetaDescription.trim().length}/160 recommended)`}
              placeholder="Direct B2B wholesale marketplace for Khaddo, Bostro, and Basosthan across Bangladesh."
              maxLength={320}
              value={defaultMetaDescription}
              onChange={(e) => setDefaultMetaDescription(e.target.value)}
            />
            <Input
              id="seo-default-keywords"
              label="Default Keywords (comma-separated)"
              placeholder="wholesale bangladesh, b2b marketplace, bulk supply, aarot"
              value={defaultKeywordsText}
              onChange={(e) => setDefaultKeywordsText(e.target.value)}
            />

            <div className="flex flex-col gap-2">
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <Input
                    id="seo-default-og-image"
                    label="Default Open Graph / Social Share Image (1200×630)"
                    placeholder="https://res.cloudinary.com/.../og-cover.jpg"
                    value={defaultOgImage}
                    onChange={(e) => setDefaultOgImage(e.target.value)}
                  />
                </div>
                <input
                  ref={ogFileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  className="hidden"
                  onChange={(e) => {
                    handleAssetUpload("og", e.target.files);
                    e.target.value = "";
                  }}
                />
                <Button
                  type="button"
                  variant="secondary"
                  isLoading={uploadingAsset === "og"}
                  onClick={() => ogFileInputRef.current?.click()}
                >
                  <UploadCloud className="h-4 w-4" aria-hidden="true" />
                  Upload
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select
                id="seo-twitter-card"
                label="Twitter / X Card Type"
                value={twitterCard}
                onChange={(e) =>
                  setTwitterCard(
                    e.target.value as "summary" | "summary_large_image"
                  )
                }
              >
                <option value="summary_large_image">
                  Summary with Large Image
                </option>
                <option value="summary">Summary</option>
              </Select>
              <Input
                id="seo-twitter-handle"
                label="Twitter / X Handle (optional)"
                placeholder="@aarotbd"
                value={twitterHandle}
                onChange={(e) => setTwitterHandle(e.target.value)}
              />
            </div>

            <div className="pt-2">
              <Button
                type="submit"
                variant="primary"
                isLoading={savingSettings}
              >
                Save Global Meta Settings
              </Button>
            </div>
          </section>

          <aside className="flex flex-col gap-4 lg:col-span-5">
            <div className="rounded-[12px] border border-line-300 bg-surface p-5">
              <p className="text-[12px] font-semibold uppercase tracking-wide text-slate-600">
                Google SERP Live Preview
              </p>
              <div className="mt-3 rounded-[8px] border border-line-300 bg-porcelain-100 p-4">
                <p className="truncate text-[12px] text-green-600">
                  {normalizedBase}
                </p>
                <p className="mt-1 text-[17px] font-semibold text-ink-900">
                  {defaultMetaTitle.trim() ||
                    siteSettings?.siteName ||
                    "Aarot Wholesale"}
                </p>
                <p className="mt-1 text-[13px] leading-snug text-slate-600">
                  {defaultMetaDescription.trim() ||
                    "Direct B2B wholesale catalog and bulk ordering across Bangladesh."}
                </p>
              </div>
            </div>

            <div className="rounded-[12px] border border-line-300 bg-surface p-5">
              <p className="text-[12px] font-semibold uppercase tracking-wide text-slate-600">
                Social Share Card Preview (Facebook / LinkedIn / WhatsApp)
              </p>
              <div className="mt-3 overflow-hidden rounded-[8px] border border-line-300 bg-porcelain-100">
                {defaultOgImage.trim() ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={defaultOgImage}
                    alt="Open Graph preview"
                    className="h-44 w-full border-b border-line-300 object-cover"
                  />
                ) : (
                  <div className="flex h-36 items-center justify-center border-b border-line-300 text-[12px] text-slate-600">
                    No default OG image set (upload or paste URL)
                  </div>
                )}
                <div className="p-3.5">
                  <p className="text-[11px] uppercase text-slate-600">
                    {normalizedBase.replace(/^https?:\/\//, "")}
                  </p>
                  <p className="mt-0.5 text-[15px] font-semibold text-ink-900">
                    {defaultMetaTitle.trim() ||
                      siteSettings?.siteName ||
                      "Aarot Wholesale"}
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-[12px] text-slate-600">
                    {defaultMetaDescription.trim() ||
                      "Wholesale catalog and tiered bulk pricing."}
                  </p>
                </div>
              </div>
            </div>
          </aside>
        </form>
      ) : null}

      {/* TAB 3: VERIFICATION & ANALYTICS */}
      {!loading && tab === "tracking" ? (
        <form
          onSubmit={handleSaveGlobalSeo}
          className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2"
        >
          <section className="flex flex-col gap-4 rounded-[12px] border border-line-300 bg-surface p-5">
            <h2 className="text-[18px] text-ink-900">
              Search Engine Verification Tags
            </h2>
            <p className="text-[13px] text-slate-600">
              Paste the verification token value (<code>content=&quot;...&quot;</code>) from each webmaster console; rendered automatically into <code>&lt;head&gt;</code>.
            </p>
            <Input
              id="seo-google-verify"
              label="Google Search Console Verification Code"
              placeholder="e.g. abcdef1234567890"
              value={googleSiteVerification}
              onChange={(e) => setGoogleSiteVerification(e.target.value)}
            />
            <Input
              id="seo-bing-verify"
              label="Bing Webmaster Verification (msvalidate.01)"
              placeholder="e.g. 1234ABCD..."
              value={bingSiteVerification}
              onChange={(e) => setBingSiteVerification(e.target.value)}
            />
            <Input
              id="seo-yandex-verify"
              label="Yandex Verification Code"
              value={yandexSiteVerification}
              onChange={(e) => setYandexSiteVerification(e.target.value)}
            />
            <Input
              id="seo-pinterest-verify"
              label="Pinterest Domain Verification"
              value={pinterestVerification}
              onChange={(e) => setPinterestVerification(e.target.value)}
            />
          </section>

          <section className="flex flex-col gap-4 rounded-[12px] border border-line-300 bg-surface p-5">
            <h2 className="text-[18px] text-ink-900">
              Analytics, Tag Manager &amp; Pixels
            </h2>
            <p className="text-[13px] text-slate-600">
              Scripts load cleanly after hydration across all storefront pages.
            </p>
            <Input
              id="seo-ga4"
              label="Google Analytics 4 Measurement ID"
              placeholder="G-XXXXXXXXXX"
              value={googleAnalyticsId}
              onChange={(e) => setGoogleAnalyticsId(e.target.value)}
            />
            <Input
              id="seo-gtm"
              label="Google Tag Manager Container ID"
              placeholder="GTM-XXXXXXX"
              value={googleTagManagerId}
              onChange={(e) => setGoogleTagManagerId(e.target.value)}
            />
            <Input
              id="seo-fb-pixel"
              label="Meta / Facebook Pixel ID"
              placeholder="123456789012345"
              value={facebookPixelId}
              onChange={(e) => setFacebookPixelId(e.target.value)}
            />
            <div className="mt-auto pt-2">
              <Button
                type="submit"
                variant="primary"
                isLoading={savingSettings}
              >
                Save Verification &amp; Tracking
              </Button>
            </div>
          </section>
        </form>
      ) : null}

      {/* TAB 4: SCHEMA, ROBOTS & SITEMAP */}
      {!loading && tab === "indexing" ? (
        <form
          onSubmit={handleSaveGlobalSeo}
          className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12"
        >
          <section className="flex flex-col gap-4 rounded-[12px] border border-line-300 bg-surface p-5 lg:col-span-6">
            <h2 className="text-[18px] text-ink-900">
              Organization / Business JSON-LD Schema
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                id="seo-org-name"
                label="Organization / Store Name"
                value={organizationName}
                onChange={(e) => setOrganizationName(e.target.value)}
              />
              <Select
                id="seo-org-type"
                label="Schema.org @type"
                value={organizationType}
                onChange={(e) => setOrganizationType(e.target.value)}
              >
                <option value="WholesaleStore">WholesaleStore</option>
                <option value="Store">Store</option>
                <option value="Organization">Organization</option>
                <option value="LocalBusiness">LocalBusiness</option>
              </Select>
            </div>

            <div className="flex items-end gap-2">
              <div className="flex-1">
                <Input
                  id="seo-org-logo"
                  label="Schema Logo URL"
                  placeholder="https://res.cloudinary.com/.../logo.png"
                  value={organizationLogo}
                  onChange={(e) => setOrganizationLogo(e.target.value)}
                />
              </div>
              <input
                ref={logoFileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                className="hidden"
                onChange={(e) => {
                  handleAssetUpload("logo", e.target.files);
                  e.target.value = "";
                }}
              />
              <Button
                type="button"
                variant="secondary"
                isLoading={uploadingAsset === "logo"}
                onClick={() => logoFileInputRef.current?.click()}
              >
                <UploadCloud className="h-4 w-4" aria-hidden="true" />
                Upload
              </Button>
            </div>

            <Textarea
              id="seo-org-sameas"
              label="Social Profile URLs (one per line for Schema sameAs)"
              placeholder={"https://facebook.com/aarots\nhttps://linkedin.com/company/aarots"}
              value={organizationSameAsText}
              onChange={(e) => setOrganizationSameAsText(e.target.value)}
            />
            <Textarea
              id="seo-custom-jsonld"
              label="Custom JSON-LD Script Object (optional, valid JSON)"
              placeholder='{"@context":"https://schema.org","@type":"WebSite",...}'
              value={headCustomJsonLd}
              onChange={(e) => setHeadCustomJsonLd(e.target.value)}
            />
          </section>

          <section className="flex flex-col gap-4 rounded-[12px] border border-line-300 bg-surface p-5 lg:col-span-6">
            <h2 className="text-[18px] text-ink-900">
              XML Sitemap &amp; robots.txt Controls
            </h2>

            <div className="flex flex-col gap-2 rounded-[8px] border border-line-300 bg-porcelain-100 p-3.5">
              <label className="flex cursor-pointer items-center gap-2 text-[14px] font-semibold text-ink-900">
                <input
                  type="checkbox"
                  checked={sitemapEnabled}
                  onChange={(e) => setSitemapEnabled(e.target.checked)}
                  className="h-4 w-4 accent-green-600"
                />
                Enable /sitemap.xml generation
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-[13px] font-semibold text-ink-900">
                <input
                  type="checkbox"
                  checked={sitemapIncludeCategories}
                  onChange={(e) => setSitemapIncludeCategories(e.target.checked)}
                  className="h-4 w-4 accent-green-600"
                />
                Include active categories in sitemap
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-[13px] font-semibold text-ink-900">
                <input
                  type="checkbox"
                  checked={sitemapIncludeProducts}
                  onChange={(e) => setSitemapIncludeProducts(e.target.checked)}
                  className="h-4 w-4 accent-green-600"
                />
                Include active products in sitemap (excluding noindex items)
              </label>
            </div>

            <Textarea
              id="seo-robots-disallow"
              label="robots.txt Disallow Paths (one path per line)"
              value={robotsDisallowText}
              onChange={(e) => setRobotsDisallowText(e.target.value)}
            />

            <Textarea
              id="seo-robots-custom"
              label="Additional robots.txt Notes / Directives (optional)"
              value={robotsCustomRules}
              onChange={(e) => setRobotsCustomRules(e.target.value)}
            />

            <div>
              <p className="mb-1 text-[12px] font-semibold text-slate-600">
                Live robots.txt Preview
              </p>
              <pre className="overflow-x-auto rounded-[8px] border border-line-300 bg-porcelain-100 p-3 font-mono text-[12px] text-ink-900">
                {generatedRobotsPreview}
              </pre>
            </div>

            <Button
              type="submit"
              variant="primary"
              isLoading={savingSettings}
            >
              Save Schema, Robots &amp; Sitemap
            </Button>
          </section>
        </form>
      ) : null}

      {/* TAB 5: REDIRECTS MANAGER */}
      {!loading && tab === "redirects" ? (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="h-fit rounded-[12px] border border-line-300 bg-surface p-5 lg:col-span-4">
            <h2 className="text-[18px] text-ink-900">Add URL Redirect</h2>
            <p className="mt-1 text-[13px] text-slate-600">
              Preserve search equity when product, category, or campaign URLs change.
            </p>
            <form
              onSubmit={handleCreateRedirect}
              className="mt-4 flex flex-col gap-3.5"
            >
              <Input
                id="redir-from"
                label="Old Path (source)"
                placeholder="/old-product-slug"
                required
                value={newFromPath}
                onChange={(e) => setNewFromPath(e.target.value)}
              />
              <Input
                id="redir-to"
                label="Destination URL or Path"
                placeholder="/product/new-slug or https://aarots.com/..."
                required
                value={newToUrl}
                onChange={(e) => setNewToUrl(e.target.value)}
              />
              <Select
                id="redir-code"
                label="HTTP Redirect Type"
                value={String(newStatusCode)}
                onChange={(e) =>
                  setNewStatusCode(
                    Number(e.target.value) as 301 | 302 | 307 | 308
                  )
                }
              >
                <option value="301">301 — Permanent Redirect</option>
                <option value="308">308 — Permanent (Preserve Method)</option>
                <option value="302">302 — Temporary Redirect</option>
                <option value="307">307 — Temporary (Preserve Method)</option>
              </Select>
              <Input
                id="redir-note"
                label="Note (optional)"
                placeholder="Reason for redirect"
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
              />
              <Button
                type="submit"
                variant="primary"
                isLoading={creatingRedirect}
                fullWidth
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Create Redirect
              </Button>
            </form>
          </section>

          <section className="rounded-[12px] border border-line-300 bg-surface p-5 lg:col-span-8">
            <h2 className="text-[18px] text-ink-900">
              Configured Redirect Rules ({redirects.length})
            </h2>
            {redirects.length === 0 ? (
              <div className="mt-4 rounded-[8px] border border-line-300 bg-porcelain-100 p-6 text-center text-[14px] text-slate-600">
                No URL redirects created yet.
              </div>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full border-collapse text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-line-300 text-[12px] text-slate-600">
                      <th className="py-2 pr-3">Rule</th>
                      <th className="px-3 py-2">Code</th>
                      <th className="px-3 py-2">Hits</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="py-2 pl-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-300">
                    {redirects.map((r) => (
                      <tr key={r._id}>
                        <td className="py-3 pr-3">
                          <div className="flex flex-wrap items-center gap-1.5 font-semibold text-ink-900">
                            <code>{r.fromPath}</code>
                            <ArrowRight className="h-3.5 w-3.5 text-slate-600" />
                            <code className="text-green-600">{r.toUrl}</code>
                          </div>
                          {r.note ? (
                            <p className="mt-0.5 text-[12px] text-slate-600">
                              {r.note}
                            </p>
                          ) : null}
                        </td>
                        <td className="px-3 py-3 font-semibold">{r.statusCode}</td>
                        <td className="px-3 py-3 font-price">{r.hits}</td>
                        <td className="px-3 py-3">
                          <button
                            type="button"
                            onClick={() => handleToggleRedirect(r)}
                            className={`cursor-pointer rounded-[6px] border px-2 py-0.5 text-[11px] font-semibold ${
                              r.isActive
                                ? "border-green-600 bg-green-600/10 text-green-600"
                                : "border-line-300 bg-porcelain-100 text-slate-600"
                            }`}
                          >
                            {r.isActive ? "ACTIVE" : "PAUSED"}
                          </button>
                        </td>
                        <td className="py-3 pl-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteRedirect(r)}
                            className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-[8px] border border-brick-600/30 px-2.5 text-[12px] font-semibold text-brick-600 hover:bg-brick-600/10"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      ) : null}

      {/* INLINE ENTITY SEO MODAL */}
      {editingEntity ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Edit SEO for ${editingEntity.name}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/50 p-4"
        >
          <div className="max-h-[90vh] w-full max-w-[680px] overflow-y-auto rounded-[12px] border border-line-300 bg-surface p-5">
            <div className="flex items-start justify-between gap-3 border-b border-line-300 pb-3">
              <div>
                <h2 className="text-[18px] text-ink-900">
                  Edit SEO — {editingEntity.name}
                </h2>
                <p className="text-[12px] text-slate-600">
                  /{editingEntity.kind}/{editingEntity.slug}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close SEO editor"
                onClick={() => setEditingEntity(null)}
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-[8px] border border-line-300 text-ink-900 hover:bg-porcelain-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSaveEntitySeo} className="mt-4 flex flex-col gap-4">
              <SeoMetadataFields
                value={entitySeoDraft}
                onChange={setEntitySeoDraft}
                fallbackTitle={editingEntity.fallbackTitle}
                fallbackDescription={editingEntity.fallbackDescription}
                previewPath={`/${editingEntity.kind}/${editingEntity.slug}`}
                baseUrl={normalizedBase}
                idPrefix="quick-entity-seo"
              />
              <div className="flex justify-end gap-2 border-t border-line-300 pt-3">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setEditingEntity(null)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  isLoading={savingEntitySeo}
                >
                  Save SEO Metadata
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
