import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { siteSettingsApi } from "@/lib/api-client";
import type { SiteSettings } from "@/lib/api-types";
import { buildWhatsAppUrl, formatTk } from "@/lib/format";
import {
  getServerSiteSettings,
  resolveCanonicalBaseUrl,
} from "@/lib/seo-server";
import { Breadcrumb } from "@/components/ui/Breadcrumb";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getServerSiteSettings();
  const baseUrl = resolveCanonicalBaseUrl(settings);
  return {
    title: "Help, Delivery & Store Policies",
    description: "Wholesale shipping, policies, and customer support.",
    alternates: { canonical: `${baseUrl}/help` },
  };
}

export default async function HelpPage() {
  let settings: SiteSettings | null = null;
  try {
    settings = await siteSettingsApi.get();
  } catch {
    settings = null;
  }

  const currencySymbol = settings?.currencySymbol || "Tk";
  const whatsappUrl = buildWhatsAppUrl(settings?.socialLinks?.whatsapp);

  return (
    <div className="mx-auto max-w-[860px] px-4 py-6 sm:px-5 lg:py-8">
      <Breadcrumb
        items={[
          { label: "Home", href: "/" },
          { label: "Help & Policies" },
        ]}
      />

      <div className="rounded-[12px] border border-line-300 bg-surface p-5 sm:p-8">
        <h1 className="text-[28px] text-ink-900 lg:text-[40px]">
          Help &amp; Policies
        </h1>
        {settings?.tagline ? (
          <p className="mt-2 text-[15px] text-slate-600">{settings.tagline}</p>
        ) : null}

        <div className="mt-6 flex flex-col gap-8 text-[15px] leading-relaxed text-slate-600">
          <section id="delivery" className="scroll-mt-24">
            <h2 className="text-[22px] text-ink-900">Shipping &amp; Delivery</h2>
            {settings ? (
              <div className="mt-3 space-y-2">
                <p>
                  Standard wholesale shipping fee:{" "}
                  <strong className="text-ink-900">
                    {formatTk(settings.defaultShippingFee, currencySymbol)}
                  </strong>
                </p>
                {typeof settings.freeShippingThreshold === "number" ? (
                  <p>
                    Free shipping threshold:{" "}
                    <strong className="text-ink-900">
                      {formatTk(settings.freeShippingThreshold, currencySymbol)}
                    </strong>
                  </p>
                ) : null}
                {settings.supportHours ? (
                  <p>
                    Support &amp; dispatch hours:{" "}
                    <strong className="text-ink-900">{settings.supportHours}</strong>
                  </p>
                ) : null}
              </div>
            ) : (
              <p className="mt-2">
                Shipping rates and support details are managed via the store settings API.
              </p>
            )}
          </section>

          {settings?.aboutUs ? (
            <section id="about" className="scroll-mt-24 border-t border-line-300 pt-6">
              <h2 className="text-[22px] text-ink-900">About Us</h2>
              <p className="mt-2 whitespace-pre-line">{settings.aboutUs}</p>
            </section>
          ) : null}

          {settings?.termsAndConditions ? (
            <section id="terms" className="scroll-mt-24 border-t border-line-300 pt-6">
              <h2 className="text-[22px] text-ink-900">Terms &amp; Conditions</h2>
              <p className="mt-2 whitespace-pre-line">{settings.termsAndConditions}</p>
            </section>
          ) : null}

          {settings?.privacyPolicy ? (
            <section id="privacy" className="scroll-mt-24 border-t border-line-300 pt-6">
              <h2 className="text-[22px] text-ink-900">Privacy Policy</h2>
              <p className="mt-2 whitespace-pre-line">{settings.privacyPolicy}</p>
            </section>
          ) : null}

          <section id="contact" className="scroll-mt-24 border-t border-line-300 pt-6">
            <h2 className="text-[22px] text-ink-900">Contact &amp; Support</h2>
            <div className="mt-3 space-y-1.5">
              {settings?.contactEmail ? (
                <p>
                  Email:{" "}
                  <a
                    href={`mailto:${settings.contactEmail}`}
                    className="font-semibold text-green-600 hover:underline"
                  >
                    {settings.contactEmail}
                  </a>
                </p>
              ) : null}
              {settings?.contactPhone ? (
                <p>
                  Phone:{" "}
                  <strong className="text-ink-900">{settings.contactPhone}</strong>
                </p>
              ) : null}
              {settings?.businessAddress ? (
                <p>
                  Address:{" "}
                  <strong className="text-ink-900">
                    {settings.businessAddress.street}, {settings.businessAddress.city}
                    {settings.businessAddress.postalCode
                      ? ` ${settings.businessAddress.postalCode}`
                      : ""}
                    , {settings.businessAddress.country}
                  </strong>
                </p>
              ) : null}
            </div>

            <div className="mt-4 flex flex-wrap gap-3">
              {whatsappUrl ? (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-[8px] border border-green-600 bg-surface px-4 text-[15px] font-semibold text-green-600 hover:bg-porcelain-100"
                >
                  Chat on WhatsApp
                </a>
              ) : null}
              <Link
                href="/order-lookup"
                className="inline-flex min-h-[44px] items-center justify-center rounded-[8px] border border-line-300 bg-porcelain-100 px-4 text-[15px] font-semibold text-ink-900 hover:border-green-600"
              >
                Track an existing order
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
