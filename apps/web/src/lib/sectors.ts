export type SectorSlug = "khaddo" | "bostro" | "basosthan";

export interface SectorMeta {
  slug: SectorSlug;
  label: string;
  englishLabel: string;
  subtitle: string;
  key: string;
}

export const SECTORS: readonly SectorMeta[] = [
  {
    slug: "khaddo",
    label: "খাদ্য",
    englishLabel: "Khaddo",
    subtitle: "Food & Staples",
    key: "khaddo",
  },
  {
    slug: "bostro",
    label: "বস্ত্র",
    englishLabel: "Bostro",
    subtitle: "Apparel & Textiles",
    key: "bostro",
  },
  {
    slug: "basosthan",
    label: "বাসস্থান",
    englishLabel: "Basosthan",
    subtitle: "Home & Living",
    key: "basosthan",
  },
] as const;

export function isSectorSlug(value: string): value is SectorSlug {
  return value === "khaddo" || value === "bostro" || value === "basosthan";
}

export function getSectorMeta(slug: string): SectorMeta | undefined {
  return SECTORS.find((s) => s.slug === slug);
}

export function getSectorLabel(slug?: string): string | undefined {
  if (!slug) return undefined;
  return getSectorMeta(slug)?.label;
}
