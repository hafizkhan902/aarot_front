export const SITE_CONFIG = {
  name: "Aarot",
  tagline: "Wholesale Catalog",
  description: "B2B wholesale catalog and ordering portal.",
  url: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
  currencyLabel: "Tk",
  currencyCode: "BDT",
  analytics: {
    fbPixelId: process.env.NEXT_PUBLIC_FB_PIXEL_ID || "",
  },
} as const;
