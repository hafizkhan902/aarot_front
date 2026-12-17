import type { ApiCategory, PricingTier, PublicProduct } from "./api-types";
import { isSectorSlug, type SectorSlug } from "./sectors";
import type { Category, Product, StockStatus } from "./types";

export function deriveStockStatus(stockQuantity: number, moq: number): StockStatus {
  if (stockQuantity <= 0 || stockQuantity < moq) return "out_of_stock";
  if (stockQuantity <= Math.max(5, moq * 2)) return "few_left";
  return "in_stock";
}

export function resolveApiCategorySector(
  cat: Pick<ApiCategory, "sector" | "parentCategory" | "slug">
): SectorSlug | undefined {
  if (cat.sector && isSectorSlug(cat.sector)) return cat.sector;
  if (isSectorSlug(cat.slug)) return cat.slug;
  if (
    cat.parentCategory &&
    typeof cat.parentCategory === "object" &&
    isSectorSlug(cat.parentCategory.slug)
  ) {
    return cat.parentCategory.slug;
  }
  return undefined;
}

export function mapApiCategory(cat: ApiCategory, index = 0): Category {
  return {
    id: cat._id,
    slug: cat.slug,
    name: cat.name,
    sector: resolveApiCategorySector(cat),
    description: cat.description ?? "",
    sortOrder: index + 1,
    parentCategory: cat.parentCategory,
    isActive: cat.isActive,
  };
}

export function mapApiProduct(
  product: PublicProduct,
  categories?: Category[]
): Product {
  const categoryObj =
    typeof product.category === "object" && product.category !== null
      ? product.category
      : undefined;
  const matchedCat = categories?.find(
    (c) =>
      c.id === (categoryObj?._id ?? product.category) ||
      c.slug === categoryObj?.slug
  );

  const categoryId =
    categoryObj?._id ??
    (typeof product.category === "string" ? product.category : "");
  const categorySlug = categoryObj?.slug ?? matchedCat?.slug ?? "all";
  const categoryName = categoryObj?.name ?? matchedCat?.name ?? "Uncategorized";
  const sector =
    product.sector && isSectorSlug(product.sector)
      ? product.sector
      : matchedCat?.sector;

  const images = (product.images ?? [])
    .filter((url) => typeof url === "string" && url.trim().length > 0)
    .map((url, idx) => ({
      url,
      alt: `${product.name}${idx > 0 ? ` (${idx + 1})` : ""}`,
    }));

  const specs = [
    { label: "SKU", value: product.sku },
    { label: "Unit", value: product.unit },
    { label: "Pack Size", value: `${product.packSize} per pack` },
    { label: "MOQ", value: `${product.moq} ${product.unit}` },
    ...(product.orderIncrement > 1
      ? [
          {
            label: "Order Increment",
            value: `${product.orderIncrement} ${product.unit}`,
          },
        ]
      : []),
  ];

  return {
    id: product._id,
    sku: product.sku,
    slug: product.slug,
    name: product.name,
    sector,
    categoryId,
    categorySlug,
    categoryName,
    seller: "",
    unit: product.unit,
    packSize: product.packSize,
    orderIncrement: product.orderIncrement,
    priceTk: product.basePrice,
    codAdvancePercent: product.codAdvancePercent ?? 0,
    pricingTiers: product.pricingTiers ?? [],
    stockQuantity: product.stockQuantity,
    images,
    shortDescription: product.description ?? "",
    specs,
    stockStatus: deriveStockStatus(product.stockQuantity, product.moq),
    minOrderQty: product.moq,
    bulkPriceNote:
      product.pricingTiers && product.pricingTiers.length > 0
        ? `Bulk tier pricing starts at ${product.pricingTiers[0].minQuantity}+ ${product.unit}`
        : undefined,
    searchKeywords: product.tags ?? [],
    isFeatured: true,
    isActive: product.isActive,
    ...(product.sellerLocation ? { sellerLocation: product.sellerLocation } : {}),
    createdAt: product.createdAt,
  };
}

export function resolveLocalTierPrice(
  basePrice: number,
  tiers: PricingTier[] | undefined,
  quantity: number
): { unitPrice: number; appliedTier: PricingTier | null } {
  if (!tiers || tiers.length === 0) {
    return { unitPrice: basePrice, appliedTier: null };
  }
  const matching = tiers.find(
    (t) =>
      quantity >= t.minQuantity &&
      (t.maxQuantity === undefined ||
        t.maxQuantity === null ||
        quantity <= t.maxQuantity)
  );
  if (!matching) {
    return { unitPrice: basePrice, appliedTier: null };
  }
  return { unitPrice: matching.unitPrice, appliedTier: matching };
}
