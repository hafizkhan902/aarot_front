import type { SectorSlug } from "./sectors";

export type Role = "admin" | "buyer" | "seller";

export type BuyerStatus = "pending" | "approved" | "rejected" | "suspended";

export type ApiOrderStatus =
  | "pending"
  | "confirmed"
  | "processing"
  | "shipped"
  | "delivered"
  | "cancelled";

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  meta: PaginationMeta;
}

export interface PaginationQueryDto {
  page?: number;
  limit?: number;
  search?: string;
}

export interface Address {
  street: string;
  city: string;
  state?: string;
  postalCode: string;
  country: string;
}

export type AddressDto = Address;

export interface PricingTier {
  minQuantity: number;
  maxQuantity?: number;
  unitPrice: number;
}

export type PricingTierDto = PricingTier;

export interface ApiUser {
  _id: string;
  email: string;
  fullName: string;
  role: Role;
  companyName: string;
  taxId?: string;
  phone?: string;
  shippingAddress?: Address;
  buyerStatus: BuyerStatus;
  sellerId?: string;
  canEditProducts?: boolean;
  mustChangePassword?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SellerAccountSummary {
  _id: string;
  email: string;
  fullName: string;
  role: "seller";
  buyerStatus?: string;
  sellerId?: string;
  canEditProducts: boolean;
  mustChangePassword?: boolean;
  createdAt?: string;
}

export interface SellerLocation {
  latitude: number;
  longitude: number;
  formattedAddress?: string;
  area?: string;
  city?: string;
  state?: string;
  country?: string;
  placeId?: string;
}

export interface PublicSellerLocation {
  companyName: string;
  area?: string;
  city?: string;
  country?: string;
  distanceKm: number;
}

export interface ApiSeller {
  _id: string;
  companyName: string;
  contactName: string;
  email?: string;
  phone: string;
  taxId?: string;
  address?: Address;
  location?: SellerLocation;
  notes?: string;
  isActive: boolean;
  user?: SellerAccountSummary | string | null;
  account?: SellerAccountSummary | string | null;
  canEditProducts?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type PaymentMethod = "bkash" | "nagad" | "cash_on_delivery";

export interface SellerOrder {
  _id: string;
  orderNumber: string;
  buyer?:
    | {
        _id: string;
        fullName: string;
        email: string;
        companyName: string;
        phone?: string;
        taxId?: string;
      }
    | string;
  items: Array<
    OrderItemLine & {
      seller?: SellerSummary | string | null;
      costPrice?: number;
    }
  >;
  subtotal: number;
  totalSavings: number;
  shippingFee: number;
  expressFee?: number;
  totalAmount: number;
  sellerUnits?: number;
  sellerSubtotal?: number;
  isExpress?: boolean;
  status: ApiOrderStatus;
  shippingAddress: Address;
  paymentMethod?: PaymentMethod;
  paymentSenderNumber?: string;
  paymentTransactionId?: string;
  advanceAmount?: number;
  codDueAmount?: number;
  poNumber?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SellerInsights {
  seller: ApiSeller;
  account?: SellerAccountSummary | string | null;
  user?: SellerAccountSummary | string | null;
  canEditProducts?: boolean;
  productCount: number;
  activeProductCount?: number;
  totalOrders: number;
  totalUnitsSold?: number;
  totalRevenue?: number;
  products?: AdminProduct[];
  recentOrders?: SellerOrder[];
}

export interface AssignSellerProductsDto {
  productIds: string[];
}

export interface AssignSellerProductsResponse {
  sellerId: string;
  matchedCount: number;
  modifiedCount: number;
  productCount: number;
  products: AdminProduct[];
}

export interface UnassignSellerProductResponse {
  unassigned: true;
  sellerId: string;
  productId: string;
}

export interface ApiCategoryRef {
  _id: string;
  name: string;
  slug: string;
}

export interface SeoMetadata {
  metaTitle?: string;
  metaDescription?: string;
  focusKeyword?: string;
  keywords?: string[];
  canonicalUrl?: string;
  ogTitle?: string;
  ogDescription?: string;
  ogImage?: string;
  noIndex?: boolean;
  noFollow?: boolean;
}

export interface GlobalSeoSettings {
  canonicalBaseUrl?: string;
  defaultMetaTitle?: string;
  titleTemplate?: string;
  defaultMetaDescription?: string;
  defaultKeywords?: string[];
  defaultOgImage?: string;
  twitterCard?: "summary" | "summary_large_image";
  twitterHandle?: string;
  googleSiteVerification?: string;
  bingSiteVerification?: string;
  yandexSiteVerification?: string;
  pinterestVerification?: string;
  googleAnalyticsId?: string;
  googleTagManagerId?: string;
  facebookPixelId?: string;
  robotsDisallowPaths?: string[];
  robotsCustomRules?: string;
  sitemapEnabled?: boolean;
  sitemapIncludeCategories?: boolean;
  sitemapIncludeProducts?: boolean;
  organizationName?: string;
  organizationType?: string;
  organizationLogo?: string;
  organizationSameAs?: string[];
  headCustomJsonLd?: string;
}

export interface SeoRedirect {
  _id: string;
  fromPath: string;
  toUrl: string;
  statusCode: 301 | 302 | 307 | 308;
  isActive: boolean;
  hits: number;
  note?: string;
  createdAt: string;
  updatedAt: string;
}

export type SeoIssueSeverity = "error" | "warning" | "info";

export interface SeoAuditIssue {
  code: string;
  severity: SeoIssueSeverity;
  message: string;
}

export interface SeoGlobalCheck {
  key: string;
  label: string;
  passed: boolean;
  severity: SeoIssueSeverity;
  detail: string;
}

export interface SeoEntityAuditItem {
  _id: string;
  kind: "product" | "category";
  name: string;
  slug: string;
  sku?: string;
  sector?: string;
  isActive: boolean;
  score: number;
  seo: SeoMetadata;
  fallbackTitle: string;
  fallbackDescription: string;
  hasImage: boolean;
  issues: SeoAuditIssue[];
}

export interface SeoDuplicateGroup {
  field: "metaTitle" | "metaDescription";
  value: string;
  targets: Array<{
    kind: "product" | "category";
    _id: string;
    name: string;
    slug: string;
  }>;
}

export interface SeoAuditOverview {
  overallScore: number;
  globalScore: number;
  entityAvgScore: number;
  summary: {
    productsCount: number;
    categoriesCount: number;
    redirectsCount: number;
    activeRedirectsCount: number;
    errorCount: number;
    warningCount: number;
    duplicateGroupsCount: number;
  };
  globalChecks: SeoGlobalCheck[];
  duplicates: SeoDuplicateGroup[];
  products: SeoEntityAuditItem[];
  categories: SeoEntityAuditItem[];
}

export interface ApiCategory {
  _id: string;
  name: string;
  slug: string;
  sector?: SectorSlug;
  description?: string;
  parentCategory?: ApiCategoryRef | string | null;
  isActive: boolean;
  seo?: SeoMetadata;
  createdAt: string;
  updatedAt: string;
}

export interface PublicProduct {
  _id: string;
  sku: string;
  name: string;
  slug: string;
  sector?: SectorSlug;
  description?: string;
  category: ApiCategoryRef | string;
  unit: string;
  packSize: number;
  moq: number;
  orderIncrement: number;
  basePrice: number;
  codAdvancePercent?: number;
  pricingTiers: PricingTier[];
  stockQuantity: number;
  images: string[];
  tags: string[];
  isActive: boolean;
  seo?: SeoMetadata;
  sellerLocation?: PublicSellerLocation;
  createdAt: string;
  updatedAt: string;
}

export type SellerSummary =
  | ApiSeller
  | {
      _id: string;
      companyName: string;
      contactName: string;
      phone: string;
      email?: string;
    };

export type MarginType = "percent" | "flat";

export type AdminProduct = PublicProduct & {
  seller?: SellerSummary | null;
  sellerSku?: string;
  costPrice?: number;
  marginType?: MarginType;
  marginValue?: number;
  internalNotes?: string;
  orderCount?: number;
  unitsOrdered?: number;
  orderRevenue?: number;
};

export interface PriceQuoteResponse {
  productId: string;
  sku: string;
  name: string;
  unit: string;
  moq: number;
  orderIncrement: number;
  stockAvailable: number;
  inStock: boolean;
  quantity: number;
  baseUnitPrice: number;
  unitPrice: number;
  lineTotal: number;
  savingsPerUnit: number;
  totalSavings: number;
  codAdvancePercent?: number;
  codAdvanceAmount?: number;
  appliedTier: PricingTier | null;
}

export interface CartProductSnapshot {
  _id: string;
  sku: string;
  name: string;
  slug: string;
  unit: string;
  packSize: number;
  moq: number;
  orderIncrement: number;
  basePrice: number;
  codAdvancePercent?: number;
  pricingTiers: PricingTier[];
  stockQuantity: number;
  images: string[];
  isActive: boolean;
}

export interface ApiCartItem {
  product: CartProductSnapshot;
  quantity: number;
  isExpress?: boolean;
  unitPrice: number;
  baseUnitPrice: number;
  lineTotal: number;
  savingsPerUnit: number;
  totalSavings: number;
  codAdvancePercent?: number;
  codAdvanceAmount?: number;
  appliedTier: PricingTier | null;
  moqValid: boolean;
  stockSufficient: boolean;
}

export interface CartResponse {
  _id: string;
  user: string;
  items: ApiCartItem[];
  summary: {
    itemCount: number;
    totalQuantity: number;
    subtotal: number;
    totalSavings: number;
    codAdvanceTotal?: number;
    hasExpressItems?: boolean;
    canCheckout: boolean;
  };
}

export interface OrderItemLine {
  product: string;
  sku: string;
  name: string;
  unit: string;
  packSize: number;
  moq: number;
  quantity: number;
  baseUnitPrice: number;
  appliedUnitPrice: number;
  lineTotal: number;
  savings: number;
  codAdvancePercent?: number;
  codAdvanceAmount?: number;
  isExpress?: boolean;
  appliedTier: PricingTier | null;
}

export interface BuyerOrder {
  _id: string;
  orderNumber: string;
  buyer: string;
  items: OrderItemLine[];
  subtotal: number;
  totalSavings: number;
  shippingFee: number;
  expressFee?: number;
  totalAmount: number;
  isExpress?: boolean;
  status: ApiOrderStatus;
  shippingAddress: Address;
  paymentMethod?: PaymentMethod;
  paymentSenderNumber?: string;
  paymentTransactionId?: string;
  advanceAmount?: number;
  codDueAmount?: number;
  poNumber?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminOrder {
  _id: string;
  orderNumber: string;
  buyer: {
    _id: string;
    fullName: string;
    email: string;
    companyName: string;
    phone?: string;
    taxId?: string;
  };
  items: Array<
    OrderItemLine & {
      seller?: SellerSummary | null;
      costPrice?: number;
    }
  >;
  subtotal: number;
  totalSavings: number;
  shippingFee: number;
  expressFee?: number;
  totalAmount: number;
  isExpress?: boolean;
  status: ApiOrderStatus;
  shippingAddress: Address;
  paymentMethod?: PaymentMethod;
  paymentSenderNumber?: string;
  paymentTransactionId?: string;
  advanceAmount?: number;
  codDueAmount?: number;
  poNumber?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface HeroBannerDto {
  title: string;
  subtitle?: string;
  imageUrl: string;
  linkUrl?: string;
  isActive: boolean;
}

export interface SocialLinksDto {
  facebook?: string;
  instagram?: string;
  linkedin?: string;
  whatsapp?: string;
}

export interface SiteSettings {
  _id: string;
  key: "default";
  siteName: string;
  tagline: string;
  logoUrl?: string;
  faviconUrl?: string;
  announcementBar?: string;
  heroTitle?: string;
  heroSubtitle?: string;
  heroImageUrl?: string;
  heroCtaText?: string;
  heroCtaLink?: string;
  banners: HeroBannerDto[];
  contactEmail?: string;
  contactPhone?: string;
  supportHours?: string;
  businessAddress?: Address;
  socialLinks?: SocialLinksDto;
  currencyCode: string;
  currencySymbol: string;
  defaultShippingFee: number;
  expressDeliveryFee?: number;
  freeShippingThreshold?: number;
  codAdvanceBkashNumber?: string;
  aboutUs?: string;
  termsAndConditions?: string;
  privacyPolicy?: string;
  footerText?: string;
  maintenanceMode: boolean;
  seo?: GlobalSeoSettings;
  createdAt: string;
  updatedAt: string;
}

export interface DeleteResponse {
  deleted: true;
  id: string;
}

export interface HealthResponse {
  status: string;
  service: string;
  timestamp: string;
}

export interface UploadedImageResult {
  url: string;
  publicId: string;
  width?: number;
  height?: number;
  format?: string;
  bytes?: number;
}

/* ---------- Request DTOs ---------- */

export interface RegisterDto {
  email: string;
  password: string;
  fullName: string;
  companyName: string;
  taxId?: string;
  phone?: string;
  shippingAddress?: AddressDto;
}

export interface LoginDto {
  email: string;
  password: string;
}

export interface ChangePasswordDto {
  newPassword: string;
  confirmPassword: string;
}

export interface AuthResponse {
  accessToken: string;
  user: ApiUser;
}

export interface UpdateProfileDto {
  fullName?: string;
  companyName?: string;
  taxId?: string;
  phone?: string;
  shippingAddress?: AddressDto;
}

export interface UserQueryDto extends PaginationQueryDto {
  role?: Role;
  buyerStatus?: BuyerStatus;
}

export interface UpdateBuyerStatusDto {
  buyerStatus: BuyerStatus;
}

export interface AdminUpdateUserDto {
  email?: string;
  fullName?: string;
  companyName?: string;
  taxId?: string;
  phone?: string;
  shippingAddress?: AddressDto;
  role?: Role;
  buyerStatus?: BuyerStatus;
}

export interface CreateCategoryDto {
  name: string;
  slug?: string;
  sector?: SectorSlug;
  description?: string;
  parentCategory?: string;
  isActive?: boolean;
  seo?: SeoMetadata;
}

export type UpdateCategoryDto = Partial<CreateCategoryDto>;

export interface ProductQueryDto extends PaginationQueryDto {
  sector?: SectorSlug;
  category?: string;
  maxMoq?: number;
  minPrice?: number;
  maxPrice?: number;
  inStockOnly?: boolean;
  lat?: number;
  lng?: number;
  radiusKm?: number;
}

export interface AdminProductQueryDto extends ProductQueryDto {
  seller?: string;
  isActive?: boolean;
}

export interface CreateProductDto {
  sku: string;
  name: string;
  slug?: string;
  sector?: SectorSlug;
  description?: string;
  category: string;
  unit?: string;
  packSize?: number;
  moq: number;
  orderIncrement?: number;
  basePrice: number;
  codAdvancePercent?: number;
  pricingTiers?: PricingTierDto[];
  stockQuantity: number;
  images?: string[];
  tags?: string[];
  isActive?: boolean;
  seo?: SeoMetadata;
  seller?: string;
  sellerSku?: string;
  costPrice?: number;
  marginType?: MarginType;
  marginValue?: number;
  internalNotes?: string;
}

export type UpdateProductDto = Partial<CreateProductDto>;

export interface AddCartItemDto {
  productId: string;
  quantity: number;
  isExpress?: boolean;
}

export interface UpdateCartItemDto {
  quantity: number;
}

export interface CreateOrderDto {
  items?: Array<{ productId: string; quantity: number; isExpress?: boolean }>;
  shippingAddress?: AddressDto;
  paymentMethod: PaymentMethod;
  paymentSenderNumber?: string;
  paymentTransactionId?: string;
  isExpress?: boolean;
  poNumber?: string;
  notes?: string;
}

export type UpdateSiteSettingsDto = Partial<{
  siteName: string;
  tagline: string;
  logoUrl: string;
  faviconUrl: string;
  announcementBar: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImageUrl: string;
  heroCtaText: string;
  heroCtaLink: string;
  banners: HeroBannerDto[];
  contactEmail: string;
  contactPhone: string;
  supportHours: string;
  businessAddress: AddressDto;
  socialLinks: SocialLinksDto;
  currencyCode: string;
  currencySymbol: string;
  defaultShippingFee: number;
  expressDeliveryFee: number;
  freeShippingThreshold: number;
  codAdvanceBkashNumber: string;
  aboutUs: string;
  termsAndConditions: string;
  privacyPolicy: string;
  footerText: string;
  maintenanceMode: boolean;
  seo: Partial<GlobalSeoSettings>;
}>;

export interface CreateSeoRedirectDto {
  fromPath: string;
  toUrl: string;
  statusCode?: 301 | 302 | 307 | 308;
  isActive?: boolean;
  note?: string;
}

export type UpdateSeoRedirectDto = Partial<CreateSeoRedirectDto>;

export interface CreateSellerDto {
  companyName: string;
  contactName: string;
  email?: string;
  phone: string;
  taxId?: string;
  address?: AddressDto;
  location?: SellerLocation;
  notes?: string;
  isActive?: boolean;
}

export type UpdateSellerDto = Partial<CreateSellerDto>;

export interface CreateSellerAccountDto {
  email: string;
  password: string;
  fullName?: string;
  canEditProducts?: boolean;
}

export interface UpdateSellerPermissionsDto {
  canEditProducts: boolean;
}

export interface AdminOrderQueryDto extends PaginationQueryDto {
  status?: ApiOrderStatus;
}

export interface AdminUpdateOrderDto {
  status?: ApiOrderStatus;
  shippingFee?: number;
  shippingAddress?: AddressDto;
  poNumber?: string;
  notes?: string;
}

export interface UpdateOrderStatusDto {
  status: ApiOrderStatus;
}

export type BannerPlacement = "home_hero";

export interface PromotionalBanner {
  _id: string;
  title: string;
  subtitle?: string;
  imageUrl: string;
  images?: string[];
  imagePublicId?: string;
  imagePublicIds?: string[];
  linkUrl?: string;
  ctaText?: string;
  placement: BannerPlacement;
  sortOrder: number;
  isActive: boolean;
  startsAt?: string;
  endsAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateBannerDto {
  title: string;
  subtitle?: string;
  imageUrl?: string;
  images?: string[];
  imagePublicId?: string;
  imagePublicIds?: string[];
  linkUrl?: string;
  ctaText?: string;
  placement?: BannerPlacement;
  sortOrder?: number;
  isActive?: boolean;
  startsAt?: string;
  endsAt?: string;
}

export type UpdateBannerDto = Partial<CreateBannerDto>;
