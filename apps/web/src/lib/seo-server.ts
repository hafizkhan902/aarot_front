import type { SiteSettings } from "./api-types";
import { SITE_CONFIG } from "./config";

function getServerApiBase(): string {
  const origin = (
    process.env.API_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    "http://localhost:4000"
  )
    .replace(/\/+$/, "")
    .replace(/\/api\/v1$/, "");
  return `${origin}/api/v1`;
}

export function resolveCanonicalBaseUrl(settings?: SiteSettings | null): string {
  const configured = settings?.seo?.canonicalBaseUrl?.trim();
  const raw = configured || SITE_CONFIG.url || "https://aarots.com";
  return raw.replace(/\/+$/, "");
}

export function safeUrl(raw?: string | null): URL {
  try {
    if (raw && raw.trim()) {
      return new URL(raw.trim());
    }
  } catch {
    // fall back to production domain
  }
  return new URL("https://aarots.com");
}

export async function getServerSiteSettings(): Promise<SiteSettings | null> {
  try {
    const res = await fetch(`${getServerApiBase()}/site-settings`, {
      cache: "no-store",
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return null;
    return (await res.json()) as SiteSettings;
  } catch {
    return null;
  }
}

export async function resolveServerRedirect(path: string): Promise<{
  matched: boolean;
  redirect?: { fromPath: string; toUrl: string; statusCode: number };
} | null> {
  try {
    const url = new URL(`${getServerApiBase()}/seo/resolve-redirect`);
    url.searchParams.set("path", path);
    const res = await fetch(url.toString(), {
      cache: "no-store",
      signal: AbortSignal.timeout(1200),
    });
    if (!res.ok) return null;
    return (await res.json()) as {
      matched: boolean;
      redirect?: { fromPath: string; toUrl: string; statusCode: number };
    };
  } catch {
    return null;
  }
}
