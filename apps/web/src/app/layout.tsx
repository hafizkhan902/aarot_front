import type { Metadata, Viewport } from "next";
import { SITE_CONFIG } from "@/lib/config";
import {
  getServerSiteSettings,
  resolveCanonicalBaseUrl,
  safeUrl,
} from "@/lib/seo-server";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getServerSiteSettings();
  const seo = settings?.seo;
  const siteName = settings?.siteName?.trim() || SITE_CONFIG.name;
  const baseUrl = resolveCanonicalBaseUrl(settings);
  const defaultTitle =
    seo?.defaultMetaTitle?.trim() ||
    `${siteName} — ${settings?.tagline?.trim() || "Bangladesh Wholesale Market Catalog"}`;
  const template = seo?.titleTemplate?.trim() || `%s | ${siteName}`;
  const description =
    seo?.defaultMetaDescription?.trim() ||
    settings?.tagline?.trim() ||
    SITE_CONFIG.description;
  const ogImage = seo?.defaultOgImage?.trim();
  const keywords = seo?.defaultKeywords?.filter(Boolean);

  const otherVerification: Record<string, string> = {};
  if (seo?.bingSiteVerification?.trim()) {
    otherVerification["msvalidate.01"] = seo.bingSiteVerification.trim();
  }
  if (seo?.pinterestVerification?.trim()) {
    otherVerification["p:domain_verify"] = seo.pinterestVerification.trim();
  }

  return {
    metadataBase: safeUrl(baseUrl),
    title: {
      default: defaultTitle,
      template,
    },
    description,
    ...(keywords && keywords.length > 0 ? { keywords } : {}),
    ...(settings?.faviconUrl?.trim()
      ? { icons: { icon: settings.faviconUrl.trim() } }
      : {}),
    ...(seo?.googleSiteVerification?.trim() ||
    seo?.yandexSiteVerification?.trim() ||
    Object.keys(otherVerification).length > 0
      ? {
          verification: {
            ...(seo?.googleSiteVerification?.trim()
              ? { google: seo.googleSiteVerification.trim() }
              : {}),
            ...(seo?.yandexSiteVerification?.trim()
              ? { yandex: seo.yandexSiteVerification.trim() }
              : {}),
            ...(Object.keys(otherVerification).length > 0
              ? { other: otherVerification }
              : {}),
          },
        }
      : {}),
    openGraph: {
      type: "website",
      locale: "en_US",
      siteName,
      title: defaultTitle,
      description,
      url: baseUrl,
      ...(ogImage ? { images: [{ url: ogImage }] } : {}),
    },
    twitter: {
      card: seo?.twitterCard || "summary_large_image",
      title: defaultTitle,
      description,
      ...(seo?.twitterHandle?.trim() ? { site: seo.twitterHandle.trim() } : {}),
      ...(ogImage ? { images: [ogImage] } : {}),
    },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0E5A4F",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const settings = await getServerSiteSettings();
  const seo = settings?.seo;
  const baseUrl = resolveCanonicalBaseUrl(settings);
  const siteName =
    seo?.organizationName?.trim() || settings?.siteName?.trim() || SITE_CONFIG.name;
  const orgLogo = seo?.organizationLogo?.trim() || settings?.logoUrl?.trim();

  const sameAs =
    seo?.organizationSameAs && seo.organizationSameAs.length > 0
      ? seo.organizationSameAs
      : [
          settings?.socialLinks?.facebook,
          settings?.socialLinks?.instagram,
          settings?.socialLinks?.linkedin,
        ].filter((u): u is string => Boolean(u && u.trim()));

  const organizationJsonLd = {
    "@context": "https://schema.org",
    "@type": seo?.organizationType?.trim() || "WholesaleStore",
    name: siteName,
    url: baseUrl,
    ...(orgLogo ? { logo: orgLogo } : {}),
    ...(sameAs.length > 0 ? { sameAs } : {}),
    ...(settings?.contactEmail || settings?.contactPhone
      ? {
          contactPoint: {
            "@type": "ContactPoint",
            ...(settings.contactPhone ? { telephone: settings.contactPhone } : {}),
            ...(settings.contactEmail ? { email: settings.contactEmail } : {}),
            contactType: "customer service",
          },
        }
      : {}),
  };

  let customJsonLd: unknown = null;
  if (seo?.headCustomJsonLd?.trim()) {
    try {
      customJsonLd = JSON.parse(seo.headCustomJsonLd.trim());
    } catch {
      customJsonLd = null;
    }
  }

  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@800&family=Figtree:wght@400;600&family=Noto+Sans+Bengali:wght@500;600;700&display=swap"
        />
      </head>
      <body className="flex min-h-dvh flex-col bg-porcelain-100 text-ink-900 antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(organizationJsonLd),
          }}
        />
        {customJsonLd ? (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify(customJsonLd),
            }}
          />
        ) : null}
        {children}
      </body>
    </html>
  );
}
