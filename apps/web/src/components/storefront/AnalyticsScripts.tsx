"use client";

import Script from "next/script";
import { SITE_CONFIG } from "@/lib/config";
import { useSiteSettingsStore } from "@/stores/siteSettingsStore";

const SAFE_TRACKING_ID = /^[A-Za-z0-9_-]{3,40}$/;

function sanitizeId(value?: string): string | null {
  const trimmed = value?.trim();
  if (!trimmed || !SAFE_TRACKING_ID.test(trimmed)) return null;
  return trimmed;
}

export function AnalyticsScripts() {
  const settings = useSiteSettingsStore((s) => s.settings);

  const ga4Id = sanitizeId(settings?.seo?.googleAnalyticsId);
  const gtmId = sanitizeId(settings?.seo?.googleTagManagerId);
  const fbPixelId =
    sanitizeId(settings?.seo?.facebookPixelId) ||
    sanitizeId(SITE_CONFIG.analytics.fbPixelId);

  return (
    <>
      {gtmId ? (
        <Script
          id="aarot-gtm"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `
              (function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
              new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
              j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
              'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
              })(window,document,'script','dataLayer','${gtmId}');
            `,
          }}
        />
      ) : null}

      {ga4Id ? (
        <>
          <Script
            id="aarot-ga4-src"
            strategy="afterInteractive"
            src={`https://www.googletagmanager.com/gtag/js?id=${ga4Id}`}
          />
          <Script
            id="aarot-ga4-init"
            strategy="afterInteractive"
            dangerouslySetInnerHTML={{
              __html: `
                window.dataLayer = window.dataLayer || [];
                function gtag(){dataLayer.push(arguments);}
                gtag('js', new Date());
                gtag('config', '${ga4Id}');
              `,
            }}
          />
        </>
      ) : null}

      {fbPixelId ? (
        <Script
          id="aarot-fb-pixel"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `
              !function(f,b,e,v,n,t,s)
              {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
              n.callMethod.apply(n,arguments):n.queue.push(arguments)};
              if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
              n.queue=[];t=b.createElement(e);t.async=!0;
              t.src=v;s=b.getElementsByTagName(e)[0];
              s.parentNode.insertBefore(t,s)}(window, document,'script',
              'https://connect.facebook.net/en_US/fbevents.js');
              fbq('init', '${fbPixelId}');
              fbq('track', 'PageView');
            `,
          }}
        />
      ) : null}
    </>
  );
}
