import type {
  ApiCategoryRef,
  PricingTier,
  PublicSellerLocation,
} from "./api-types";
import type { SectorSlug } from "./sectors";

export type StockStatus = "in_stock" | "few_left" | "out_of_stock";

export type OrderStatus =
  | "pending"
  | "confirmed"
  | "processing"
  | "shipped"
  | "delivered"
  | "cancelled";

export type PaymentMethod = "cod" | "bkash" | "nagad";

export interface Category {
  id: string;
  slug: string;
  name: string;
  sector?: SectorSlug;
  description: string;
  image?: string;
  sortOrder: number;
  productCount?: number;
  parentCategory?: ApiCategoryRef | string | null;
  isActive?: boolean;
}

export interface ProductVariant {
  id: string;
  label: string;
  type: "size" | "color";
  priceOverrideTk?: number;
  stockStatus: StockStatus;
}

export interface ProductSpec {
  label: string;
  value: string;
}

export interface ProductImage {
  url: string;
  alt: string;
}

export interface Product {
  id: string;
  sku?: string;
  slug: string;
  name: string;
  sector?: SectorSlug;
  categoryId?: string;
  categorySlug: string;
  categoryName: string;
  seller: string;
  unit?: string;
  packSize?: number;
  orderIncrement?: number;
  priceTk: number;
  codAdvancePercent?: number;
  compareAtPriceTk?: number;
  pricingTiers?: PricingTier[];
  stockQuantity?: number;
  images: ProductImage[];
  shortDescription: string;
  specs: ProductSpec[];
  variants?: ProductVariant[];
  stockStatus: StockStatus;
  minOrderQty?: number;
  bulkPriceNote?: string;
  warrantyNote?: string;
  searchKeywords?: string[];
  isFeatured: boolean;
  isActive: boolean;
  sellerLocation?: PublicSellerLocation;
  createdAt: string;
}

export interface CartItem {
  productId: string;
  slug: string;
  name: string;
  image: string;
  variantId?: string;
  variantLabel?: string;
  unit?: string;
  packSize?: number;
  orderIncrement?: number;
  stockQuantity?: number;
  unitPriceTk: number;
  baseUnitPriceTk?: number;
  savingsPerUnitTk?: number;
  codAdvancePercent?: number;
  quantity: number;
  isExpress?: boolean;
  minOrderQty: number;
  moqValid?: boolean;
  stockSufficient?: boolean;
}

export interface RestockAlert {
  id: string;
  productId: string;
  productName: string;
  phone: string;
  createdAt: string;
}
