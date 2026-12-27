"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAccessToken, useIsAdmin } from "@/stores/authStore";
import { useSiteSettingsStore } from "@/stores/siteSettingsStore";
import { useToastStore } from "@/stores/toastStore";
import { ApiError, adminSettingsApi } from "@/lib/api-client";
import type { UpdateSiteSettingsDto } from "@/lib/api-types";
import { useMounted } from "@/lib/useMounted";
import { Button } from "@/components/ui/Button";
import { Input, Textarea } from "@/components/ui/Input";

export default function AdminSettingsPage() {
  const router = useRouter();
  const hydrated = useMounted();
  const accessToken = useAccessToken();
  const isAdmin = useIsAdmin();
  const setStoreSettings = useSiteSettingsStore((s) => s.setSettings);
  const showToast = useToastStore((s) => s.showToast);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [siteName, setSiteName] = useState("");
  const [tagline, setTagline] = useState("");
  const [announcementBar, setAnnouncementBar] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [supportHours, setSupportHours] = useState("");
  const [currencyCode, setCurrencyCode] = useState("BDT");
  const [currencySymbol, setCurrencySymbol] = useState("Tk");
  const [defaultShippingFee, setDefaultShippingFee] = useState("70");
  const [expressDeliveryFee, setExpressDeliveryFee] = useState("0");
  const [freeShippingThreshold, setFreeShippingThreshold] = useState("");
  const [codAdvanceBkashNumber, setCodAdvanceBkashNumber] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [facebook, setFacebook] = useState("");
  const [footerText, setFooterText] = useState("");
  const [maintenanceMode, setMaintenanceMode] = useState(false);

  useEffect(() => {
    if (!hydrated) return;
    if (!accessToken || !isAdmin) {
      router.replace("/account/login");
      return;
    }

    let cancelled = false;
    adminSettingsApi
      .get(accessToken)
      .then((s) => {
        if (cancelled) return;
        setSiteName(s.siteName ?? "");
        setTagline(s.tagline ?? "");
        setAnnouncementBar(s.announcementBar ?? "");
        setContactEmail(s.contactEmail ?? "");
        setContactPhone(s.contactPhone ?? "");
        setSupportHours(s.supportHours ?? "");
        setCurrencyCode(s.currencyCode ?? "BDT");
        setCurrencySymbol(s.currencySymbol ?? "Tk");
        setDefaultShippingFee(String(s.defaultShippingFee ?? 0));
        setExpressDeliveryFee(String(s.expressDeliveryFee ?? 0));
        setFreeShippingThreshold(
          typeof s.freeShippingThreshold === "number"
            ? String(s.freeShippingThreshold)
            : ""
        );
        setCodAdvanceBkashNumber(s.codAdvanceBkashNumber ?? "");
        setWhatsapp(s.socialLinks?.whatsapp ?? "");
        setFacebook(s.socialLinks?.facebook ?? "");
        setFooterText(s.footerText ?? "");
        setMaintenanceMode(Boolean(s.maintenanceMode));
        setLoading(false);
      })
      .catch((err) => {
        if (!cancelled) {
          showToast(
            err instanceof ApiError ? err.message : "Failed to load settings",
            "error"
          );
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [hydrated, accessToken, isAdmin, router, showToast]);

  if (!hydrated || !accessToken || !isAdmin) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const dto: UpdateSiteSettingsDto = {
        siteName: siteName.trim(),
        tagline: tagline.trim(),
        announcementBar: announcementBar.trim(),
        contactEmail: contactEmail.trim() || undefined,
        contactPhone: contactPhone.trim() || undefined,
        supportHours: supportHours.trim() || undefined,
        currencyCode: currencyCode.trim() || "BDT",
        currencySymbol: currencySymbol.trim() || "Tk",
        defaultShippingFee: Math.max(0, Number(defaultShippingFee) || 0),
        expressDeliveryFee: Math.max(0, Number(expressDeliveryFee) || 0),
        ...(freeShippingThreshold.trim() !== ""
          ? {
              freeShippingThreshold: Math.max(
                0,
                Number(freeShippingThreshold) || 0
              ),
            }
          : {}),
        codAdvanceBkashNumber: codAdvanceBkashNumber.trim() || undefined,
        socialLinks: {
          ...(whatsapp.trim() ? { whatsapp: whatsapp.trim() } : {}),
          ...(facebook.trim() ? { facebook: facebook.trim() } : {}),
        },
        footerText: footerText.trim() || undefined,
        maintenanceMode,
      };
      const updated = await adminSettingsApi.patch(accessToken, dto);
      setStoreSettings(updated);
      showToast("Website settings saved");
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Failed to save settings",
        "error"
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-[820px] px-4 py-6 sm:px-5 lg:py-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[26px] text-ink-900 sm:text-[32px]">
            Website Settings
          </h1>
          <p className="text-[14px] text-slate-600">
            Configure storefront branding, shipping defaults, and maintenance mode via
            `/api/v1/admin/site-settings`.
          </p>
        </div>
        <Link
          href="/admin/seo"
          className="inline-flex min-h-[38px] items-center rounded-[8px] border border-green-600 bg-surface px-3.5 text-[13px] font-semibold text-green-600 hover:bg-porcelain-100"
        >
          Open SEO Control Center
        </Link>
      </div>

      {loading ? (
        <div className="mt-6 h-64 rounded-[12px] border border-line-300 bg-surface animate-skeleton" />
      ) : (
        <form
          onSubmit={handleSave}
          className="mt-6 flex flex-col gap-4 rounded-[12px] border border-line-300 bg-surface p-5 sm:p-6"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              id="set-site-name"
              label="Site name"
              required
              value={siteName}
              onChange={(e) => setSiteName(e.target.value)}
            />
            <Input
              id="set-tagline"
              label="Tagline"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
            />
            <div className="sm:col-span-2">
              <Input
                id="set-announcement"
                label="Announcement bar (optional)"
                value={announcementBar}
                onChange={(e) => setAnnouncementBar(e.target.value)}
              />
            </div>
            <Input
              id="set-email"
              label="Contact email"
              type="email"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
            />
            <Input
              id="set-phone"
              label="Contact phone"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
            />
            <Input
              id="set-hours"
              label="Support hours"
              value={supportHours}
              onChange={(e) => setSupportHours(e.target.value)}
            />
            <Input
              id="set-whatsapp"
              label="WhatsApp link / number"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
            />
            <Input
              id="set-currency-code"
              label="Currency code"
              value={currencyCode}
              onChange={(e) => setCurrencyCode(e.target.value)}
            />
            <Input
              id="set-currency-symbol"
              label="Currency symbol"
              value={currencySymbol}
              onChange={(e) => setCurrencySymbol(e.target.value)}
            />
            <Input
              id="set-shipping-fee"
              label="Default shipping fee"
              type="number"
              min={0}
              value={defaultShippingFee}
              onChange={(e) => setDefaultShippingFee(e.target.value)}
            />
            <Input
              id="set-express-fee"
              label="Express delivery fee"
              type="number"
              min={0}
              value={expressDeliveryFee}
              onChange={(e) => setExpressDeliveryFee(e.target.value)}
            />
            <Input
              id="set-free-threshold"
              label="Free shipping threshold (optional)"
              type="number"
              min={0}
              value={freeShippingThreshold}
              onChange={(e) => setFreeShippingThreshold(e.target.value)}
            />
            <div className="sm:col-span-2">
              <Input
                id="set-cod-advance-bkash"
                label="bKash number for COD advance payments"
                placeholder="e.g., 01712345678"
                value={codAdvanceBkashNumber}
                onChange={(e) => setCodAdvanceBkashNumber(e.target.value)}
              />
              <p className="mt-1 text-[12px] text-slate-600">
                Shown at checkout whenever a buyer selects Cash on Delivery for
                products that require an advance percentage.
              </p>
            </div>
            <div className="sm:col-span-2">
              <Input
                id="set-facebook"
                label="Facebook URL"
                value={facebook}
                onChange={(e) => setFacebook(e.target.value)}
              />
            </div>
            <div className="sm:col-span-2">
              <Textarea
                id="set-footer"
                label="Footer text"
                value={footerText}
                onChange={(e) => setFooterText(e.target.value)}
              />
            </div>
          </div>

          <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-[14px] font-semibold text-brick-600">
            <input
              type="checkbox"
              checked={maintenanceMode}
              onChange={(e) => setMaintenanceMode(e.target.checked)}
              className="h-5 w-5 accent-brick-600"
            />
            Enable maintenance mode (hides storefront from buyers)
          </label>

          <Button type="submit" variant="primary" isLoading={saving}>
            Save website settings
          </Button>
        </form>
      )}
    </div>
  );
}
