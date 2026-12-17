"use client";

import React, { useEffect } from "react";
import { Header } from "./Header";
import { Footer } from "./Footer";
import { CartDrawer } from "./CartDrawer";
import { FloatingActions } from "./FloatingActions";
import { AnalyticsScripts } from "./AnalyticsScripts";
import { ToastContainer } from "@/components/ui/Toast";
import { useAppDataStore } from "@/stores/appDataStore";
import { useSiteSettingsStore } from "@/stores/siteSettingsStore";
import { useAuthStore } from "@/stores/authStore";
import { useCartStore } from "@/stores/cartStore";

export function StorefrontShell({ children }: { children: React.ReactNode }) {
  const fetchCatalog = useAppDataStore((s) => s.fetchCatalog);
  const fetchSettings = useSiteSettingsStore((s) => s.fetchSettings);
  const settings = useSiteSettingsStore((s) => s.settings);
  const accessToken = useAuthStore((s) => s.accessToken);
  const syncWithBackend = useCartStore((s) => s.syncWithBackend);

  useEffect(() => {
    fetchSettings();
    fetchCatalog();
  }, [fetchSettings, fetchCatalog]);

  useEffect(() => {
    if (accessToken) {
      syncWithBackend();
    }
  }, [accessToken, syncWithBackend]);

  return (
    <>
      <AnalyticsScripts />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-[8px] focus:bg-marigold-400 focus:px-4 focus:py-2 focus:font-semibold focus:text-ink-900"
      >
        Skip to content
      </a>
      {settings?.announcementBar ? (
        <div className="border-b border-line-300 bg-green-600 px-4 py-1.5 text-center text-[13px] font-semibold text-white">
          {settings.announcementBar}
        </div>
      ) : null}
      <Header />
      <main id="main-content" className="flex-1">
        {settings?.maintenanceMode ? (
          <div className="mx-auto max-w-[720px] px-4 py-12 text-center">
            <div className="rounded-[12px] border border-line-300 bg-surface p-8">
              <h1 className="text-[28px] text-ink-900">
                {settings.siteName} is temporarily under maintenance
              </h1>
              <p className="mt-2 text-[15px] text-slate-600">
                Please check back shortly or reach us at{" "}
                {settings.contactPhone || settings.contactEmail || "support"}.
              </p>
            </div>
          </div>
        ) : (
          children
        )}
      </main>
      <Footer />
      <FloatingActions />
      <CartDrawer />
      <ToastContainer />
    </>
  );
}
