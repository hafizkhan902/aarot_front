import type {
  AddCartItemDto,
  AdminOrder,
  AdminOrderQueryDto,
  AdminProduct,
  AdminProductQueryDto,
  AdminUpdateOrderDto,
  AdminUpdateUserDto,
  ApiCategory,
  ApiSeller,
  ApiUser,
  AssignSellerProductsDto,
  AssignSellerProductsResponse,
  AuthResponse,
  BuyerOrder,
  CartResponse,
  ChangePasswordDto,
  CreateCategoryDto,
  CreateOrderDto,
  CreateProductDto,
  CreateSellerAccountDto,
  CreateSellerDto,
  DeleteResponse,
  HealthResponse,
  LoginDto,
  PaginatedResponse,
  PaginationQueryDto,
  PriceQuoteResponse,
  ProductQueryDto,
  PromotionalBanner,
  PublicProduct,
  RegisterDto,
  BannerPlacement,
  CreateBannerDto,
  UpdateBannerDto,
  SellerInsights,
  SellerOrder,
  SeoAuditOverview,
  SeoMetadata,
  SeoRedirect,
  SiteSettings,
  CreateSeoRedirectDto,
  UpdateSeoRedirectDto,
  UnassignSellerProductResponse,
  UpdateBuyerStatusDto,
  UpdateCartItemDto,
  UpdateCategoryDto,
  UpdateOrderStatusDto,
  UpdateProductDto,
  UpdateProfileDto,
  UpdateSellerDto,
  UpdateSellerPermissionsDto,
  UpdateSiteSettingsDto,
  UploadedImageResult,
  UserQueryDto,
} from "./api-types";

export class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

function getApiBasePrefix(): string {
  if (typeof window !== "undefined") {
    // Browser calls go through Next.js same-origin /api/v1 proxy -> process.env.API_URL
    return "/api/v1";
  }
  const serverOrigin = (
    process.env.API_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    "http://localhost:4000"
  )
    .replace(/\/+$/, "")
    .replace(/\/api\/v1$/, "");
  return `${serverOrigin}/api/v1`;
}

function buildQuery(params?: object): string {
  if (!params) return "";
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === "") continue;
    sp.set(k, String(v));
  }
  const str = sp.toString();
  return str ? `?${str}` : "";
}

async function apiRequest<T>(
  path: string,
  options: {
    method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
    token?: string | null;
    body?: unknown;
    query?: object;
  } = {}
): Promise<T> {
  const method = options.method ?? "GET";
  const url = `${getApiBasePrefix()}${path}${buildQuery(options.query)}`;

  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }
  const isFormData =
    typeof FormData !== "undefined" && options.body instanceof FormData;
  if (options.body !== undefined && !isFormData) {
    headers["Content-Type"] = "application/json";
  }

  const res = await fetch(url, {
    method,
    headers,
    body:
      options.body !== undefined
        ? isFormData
          ? (options.body as FormData)
          : JSON.stringify(options.body)
        : undefined,
    cache: "no-store",
  });

  const text = await res.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    if (parsed && typeof parsed === "object" && "message" in parsed) {
      const msg = (parsed as { message: unknown }).message;
      if (Array.isArray(msg)) {
        message = msg.map(String).join(". ");
      } else if (typeof msg === "string" && msg.trim()) {
        message = msg;
      }
    }
    throw new ApiError(message, res.status, parsed);
  }

  return parsed as T;
}

/* 1. Health */
export const healthApi = {
  check: () => apiRequest<HealthResponse>("/health"),
};

/* 2. Auth */
export const authApi = {
  register: (body: RegisterDto) =>
    apiRequest<AuthResponse>("/auth/register", { method: "POST", body }),
  login: (body: LoginDto) =>
    apiRequest<AuthResponse>("/auth/login", { method: "POST", body }),
  changePassword: (token: string, body: ChangePasswordDto) =>
    apiRequest<AuthResponse>("/auth/change-password", {
      method: "POST",
      token,
      body,
    }),
};

/* 3. Public Website Settings */
export const siteSettingsApi = {
  get: () => apiRequest<SiteSettings>("/site-settings"),
};

/* 4. Users */
export const usersApi = {
  getMe: (token: string) => apiRequest<ApiUser>("/users/me", { token }),
  updateMe: (token: string, body: UpdateProfileDto) =>
    apiRequest<ApiUser>("/users/me", { method: "PATCH", token, body }),
  list: (token: string, query?: UserQueryDto) =>
    apiRequest<PaginatedResponse<ApiUser>>("/users", { token, query }),
  getById: (token: string, id: string) =>
    apiRequest<ApiUser>(`/users/${encodeURIComponent(id)}`, { token }),
  updateStatus: (token: string, id: string, body: UpdateBuyerStatusDto) =>
    apiRequest<ApiUser>(`/users/${encodeURIComponent(id)}/status`, {
      method: "PATCH",
      token,
      body,
    }),
};

/* 5. Categories (Public & Admin mounted) */
export const categoriesApi = {
  list: (query?: { includeInactive?: "true" | "false"; sector?: string }) =>
    apiRequest<ApiCategory[]>("/categories", { query }),
  getById: (id: string) =>
    apiRequest<ApiCategory>(`/categories/${encodeURIComponent(id)}`),
  create: (token: string, body: CreateCategoryDto) =>
    apiRequest<ApiCategory>("/categories", { method: "POST", token, body }),
  update: (token: string, id: string, body: UpdateCategoryDto) =>
    apiRequest<ApiCategory>(`/categories/${encodeURIComponent(id)}`, {
      method: "PATCH",
      token,
      body,
    }),
  remove: (token: string, id: string) =>
    apiRequest<DeleteResponse>(`/categories/${encodeURIComponent(id)}`, {
      method: "DELETE",
      token,
    }),
};

/* 6. Products (Public Wholesale Catalog) */
export const productsApi = {
  list: (query?: ProductQueryDto) =>
    apiRequest<PaginatedResponse<PublicProduct>>("/products", { query }),
  getById: (id: string) =>
    apiRequest<PublicProduct>(`/products/${encodeURIComponent(id)}`),
  getQuote: (id: string, quantity: number) =>
    apiRequest<PriceQuoteResponse>(
      `/products/${encodeURIComponent(id)}/quote`,
      { query: { quantity } }
    ),
};

/* 7. Cart */
export const cartApi = {
  get: (token: string) => apiRequest<CartResponse>("/cart", { token }),
  addItem: (token: string, body: AddCartItemDto) =>
    apiRequest<CartResponse>("/cart/items", { method: "POST", token, body }),
  updateItem: (token: string, productId: string, body: UpdateCartItemDto) =>
    apiRequest<CartResponse>(
      `/cart/items/${encodeURIComponent(productId)}`,
      { method: "PATCH", token, body }
    ),
  removeItem: (token: string, productId: string) =>
    apiRequest<CartResponse>(
      `/cart/items/${encodeURIComponent(productId)}`,
      { method: "DELETE", token }
    ),
  clear: (token: string) =>
    apiRequest<CartResponse>("/cart", { method: "DELETE", token }),
};

/* 8. Orders (Buyer) */
export const ordersApi = {
  create: (token: string, body: CreateOrderDto) =>
    apiRequest<BuyerOrder>("/orders", { method: "POST", token, body }),
  list: (token: string, query?: PaginationQueryDto) =>
    apiRequest<PaginatedResponse<BuyerOrder>>("/orders", { token, query }),
  getById: (token: string, id: string) =>
    apiRequest<BuyerOrder>(`/orders/${encodeURIComponent(id)}`, { token }),
  cancel: (token: string, id: string) =>
    apiRequest<BuyerOrder>(`/orders/${encodeURIComponent(id)}/cancel`, {
      method: "PATCH",
      token,
    }),
};

/* 9. Admin — Website Settings */
export const adminSettingsApi = {
  get: (token: string) =>
    apiRequest<SiteSettings>("/admin/site-settings", { token }),
  patch: (token: string, body: UpdateSiteSettingsDto) =>
    apiRequest<SiteSettings>("/admin/site-settings", {
      method: "PATCH",
      token,
      body,
    }),
  put: (token: string, body: UpdateSiteSettingsDto) =>
    apiRequest<SiteSettings>("/admin/site-settings", {
      method: "PUT",
      token,
      body,
    }),
};

/* 10. Admin — Users */
export const adminUsersApi = {
  list: (token: string, query?: UserQueryDto) =>
    apiRequest<PaginatedResponse<ApiUser>>("/admin/users", { token, query }),
  getById: (token: string, id: string) =>
    apiRequest<ApiUser>(`/admin/users/${encodeURIComponent(id)}`, { token }),
  patch: (token: string, id: string, body: AdminUpdateUserDto) =>
    apiRequest<ApiUser>(`/admin/users/${encodeURIComponent(id)}`, {
      method: "PATCH",
      token,
      body,
    }),
  put: (token: string, id: string, body: AdminUpdateUserDto) =>
    apiRequest<ApiUser>(`/admin/users/${encodeURIComponent(id)}`, {
      method: "PUT",
      token,
      body,
    }),
  updateStatus: (token: string, id: string, body: UpdateBuyerStatusDto) =>
    apiRequest<ApiUser>(`/admin/users/${encodeURIComponent(id)}/status`, {
      method: "PATCH",
      token,
      body,
    }),
  remove: (token: string, id: string) =>
    apiRequest<DeleteResponse>(`/admin/users/${encodeURIComponent(id)}`, {
      method: "DELETE",
      token,
    }),
};

/* 11. Admin — Internal Sellers */
export const adminSellersApi = {
  create: (token: string, body: CreateSellerDto) =>
    apiRequest<ApiSeller>("/admin/sellers", { method: "POST", token, body }),
  list: (
    token: string,
    query?: PaginationQueryDto & { isActive?: "true" | "false" }
  ) =>
    apiRequest<PaginatedResponse<ApiSeller>>("/admin/sellers", {
      token,
      query,
    }),
  getById: (token: string, id: string) =>
    apiRequest<ApiSeller>(`/admin/sellers/${encodeURIComponent(id)}`, { token }),
  update: (token: string, id: string, body: UpdateSellerDto) =>
    apiRequest<ApiSeller>(`/admin/sellers/${encodeURIComponent(id)}`, {
      method: "PATCH",
      token,
      body,
    }),
  remove: (token: string, id: string) =>
    apiRequest<DeleteResponse>(`/admin/sellers/${encodeURIComponent(id)}`, {
      method: "DELETE",
      token,
    }),
  getInsights: (token: string, id: string) =>
    apiRequest<SellerInsights>(
      `/admin/sellers/${encodeURIComponent(id)}/insights`,
      { token }
    ),
  createAccount: (token: string, id: string, body: CreateSellerAccountDto) =>
    apiRequest<ApiSeller>(
      `/admin/sellers/${encodeURIComponent(id)}/account`,
      { method: "POST", token, body }
    ),
  updatePermissions: (
    token: string,
    id: string,
    body: UpdateSellerPermissionsDto
  ) =>
    apiRequest<ApiSeller>(
      `/admin/sellers/${encodeURIComponent(id)}/permissions`,
      { method: "PATCH", token, body }
    ),
  listProducts: (token: string, id: string, query?: AdminProductQueryDto) =>
    apiRequest<PaginatedResponse<AdminProduct>>(
      `/admin/sellers/${encodeURIComponent(id)}/products`,
      { token, query }
    ),
  assignProducts: (
    token: string,
    id: string,
    body: AssignSellerProductsDto
  ) =>
    apiRequest<AssignSellerProductsResponse>(
      `/admin/sellers/${encodeURIComponent(id)}/products`,
      { method: "POST", token, body }
    ),
  unassignProduct: (token: string, id: string, productId: string) =>
    apiRequest<UnassignSellerProductResponse>(
      `/admin/sellers/${encodeURIComponent(id)}/products/${encodeURIComponent(productId)}`,
      { method: "DELETE", token }
    ),
};

/* 12. Admin — Categories */
export const adminCategoriesApi = {
  list: (
    token: string,
    query?: { includeInactive?: "true" | "false"; sector?: string }
  ) => apiRequest<ApiCategory[]>("/admin/categories", { token, query }),
  getById: (token: string, id: string) =>
    apiRequest<ApiCategory>(`/admin/categories/${encodeURIComponent(id)}`, {
      token,
    }),
  create: (token: string, body: CreateCategoryDto) =>
    apiRequest<ApiCategory>("/admin/categories", {
      method: "POST",
      token,
      body,
    }),
  patch: (token: string, id: string, body: UpdateCategoryDto) =>
    apiRequest<ApiCategory>(`/admin/categories/${encodeURIComponent(id)}`, {
      method: "PATCH",
      token,
      body,
    }),
  put: (token: string, id: string, body: UpdateCategoryDto) =>
    apiRequest<ApiCategory>(`/admin/categories/${encodeURIComponent(id)}`, {
      method: "PUT",
      token,
      body,
    }),
  remove: (token: string, id: string) =>
    apiRequest<DeleteResponse>(`/admin/categories/${encodeURIComponent(id)}`, {
      method: "DELETE",
      token,
    }),
};

/* 13. Admin — Products */
export const adminProductsApi = {
  create: (token: string, body: CreateProductDto) =>
    apiRequest<AdminProduct>("/admin/products", {
      method: "POST",
      token,
      body,
    }),
  list: (token: string, query?: AdminProductQueryDto) =>
    apiRequest<PaginatedResponse<AdminProduct>>("/admin/products", {
      token,
      query,
    }),
  getById: (token: string, id: string) =>
    apiRequest<AdminProduct>(`/admin/products/${encodeURIComponent(id)}`, {
      token,
    }),
  patch: (token: string, id: string, body: UpdateProductDto) =>
    apiRequest<AdminProduct>(`/admin/products/${encodeURIComponent(id)}`, {
      method: "PATCH",
      token,
      body,
    }),
  put: (token: string, id: string, body: UpdateProductDto) =>
    apiRequest<AdminProduct>(`/admin/products/${encodeURIComponent(id)}`, {
      method: "PUT",
      token,
      body,
    }),
  remove: (token: string, id: string) =>
    apiRequest<DeleteResponse>(`/admin/products/${encodeURIComponent(id)}`, {
      method: "DELETE",
      token,
    }),
};

/* 14. Admin — Orders */
export const adminOrdersApi = {
  list: (token: string, query?: AdminOrderQueryDto) =>
    apiRequest<PaginatedResponse<AdminOrder>>("/admin/orders", {
      token,
      query,
    }),
  getById: (token: string, id: string) =>
    apiRequest<AdminOrder>(`/admin/orders/${encodeURIComponent(id)}`, {
      token,
    }),
  patch: (token: string, id: string, body: AdminUpdateOrderDto) =>
    apiRequest<AdminOrder>(`/admin/orders/${encodeURIComponent(id)}`, {
      method: "PATCH",
      token,
      body,
    }),
  put: (token: string, id: string, body: AdminUpdateOrderDto) =>
    apiRequest<AdminOrder>(`/admin/orders/${encodeURIComponent(id)}`, {
      method: "PUT",
      token,
      body,
    }),
  updateStatus: (token: string, id: string, body: UpdateOrderStatusDto) =>
    apiRequest<AdminOrder>(`/admin/orders/${encodeURIComponent(id)}/status`, {
      method: "PATCH",
      token,
      body,
    }),
  remove: (token: string, id: string) =>
    apiRequest<DeleteResponse>(`/admin/orders/${encodeURIComponent(id)}`, {
      method: "DELETE",
      token,
    }),
};

/* 15. Seller Portal (Authenticated Seller) */
export const sellerPortalApi = {
  getInsights: (token: string) =>
    apiRequest<SellerInsights>("/seller/me", { token }),
  getProfile: (token: string) =>
    apiRequest<SellerInsights>("/seller/profile", { token }),
  listProducts: (token: string, query?: AdminProductQueryDto) =>
    apiRequest<PaginatedResponse<AdminProduct>>("/seller/products", {
      token,
      query,
    }),
  getProduct: (token: string, id: string) =>
    apiRequest<AdminProduct>(`/seller/products/${encodeURIComponent(id)}`, {
      token,
    }),
  createProduct: (token: string, body: CreateProductDto) =>
    apiRequest<AdminProduct>("/seller/products", {
      method: "POST",
      token,
      body,
    }),
  updateProduct: (token: string, id: string, body: UpdateProductDto) =>
    apiRequest<AdminProduct>(`/seller/products/${encodeURIComponent(id)}`, {
      method: "PATCH",
      token,
      body,
    }),
  listOrders: (token: string, query?: AdminOrderQueryDto) =>
    apiRequest<PaginatedResponse<SellerOrder>>("/seller/orders", {
      token,
      query,
    }),
};

/* 16. Cloudinary Image Uploads (Admin & permitted Seller) */
export const uploadsApi = {
  uploadProductImage: (token: string, file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return apiRequest<UploadedImageResult>("/uploads/product-image", {
      method: "POST",
      token,
      body: formData,
    });
  },
  uploadProductImages: (token: string, files: File[]) => {
    const formData = new FormData();
    for (const file of files) {
      formData.append("files", file);
    }
    return apiRequest<{ items: UploadedImageResult[] }>(
      "/uploads/product-images",
      {
        method: "POST",
        token,
        body: formData,
      }
    );
  },
  uploadBannerImage: (token: string, file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return apiRequest<UploadedImageResult>("/uploads/banner-image", {
      method: "POST",
      token,
      body: formData,
    });
  },
  uploadBannerImages: (token: string, files: File[]) => {
    const formData = new FormData();
    for (const file of files) {
      formData.append("files", file);
    }
    return apiRequest<{ items: UploadedImageResult[] }>(
      "/uploads/banner-images",
      {
        method: "POST",
        token,
        body: formData,
      }
    );
  },
};

/* 18. Promotional Banners (Public + Admin) */
export const bannersApi = {
  list: (placement: BannerPlacement = "home_hero") =>
    apiRequest<PromotionalBanner[]>("/banners", { query: { placement } }),
};

export const adminBannersApi = {
  list: (token: string) =>
    apiRequest<PromotionalBanner[]>("/admin/banners", { token }),
  create: (token: string, body: CreateBannerDto) =>
    apiRequest<PromotionalBanner>("/admin/banners", {
      method: "POST",
      token,
      body,
    }),
  patch: (token: string, id: string, body: UpdateBannerDto) =>
    apiRequest<PromotionalBanner>(`/admin/banners/${encodeURIComponent(id)}`, {
      method: "PATCH",
      token,
      body,
    }),
  remove: (token: string, id: string) =>
    apiRequest<DeleteResponse>(`/admin/banners/${encodeURIComponent(id)}`, {
      method: "DELETE",
      token,
    }),
};

/* 17. SEO (Public + Admin) */
export const seoApi = {
  listRedirects: () => apiRequest<SeoRedirect[]>("/seo/redirects"),
  resolveRedirect: (path: string) =>
    apiRequest<{
      matched: boolean;
      redirect?: { fromPath: string; toUrl: string; statusCode: number };
    }>("/seo/resolve-redirect", { query: { path } }),
};

export const adminSeoApi = {
  getOverview: (token: string) =>
    apiRequest<SeoAuditOverview>("/admin/seo/overview", { token }),
  listRedirects: (token: string) =>
    apiRequest<SeoRedirect[]>("/admin/seo/redirects", { token }),
  createRedirect: (token: string, body: CreateSeoRedirectDto) =>
    apiRequest<SeoRedirect>("/admin/seo/redirects", {
      method: "POST",
      token,
      body,
    }),
  updateRedirect: (token: string, id: string, body: UpdateSeoRedirectDto) =>
    apiRequest<SeoRedirect>(`/admin/seo/redirects/${encodeURIComponent(id)}`, {
      method: "PATCH",
      token,
      body,
    }),
  deleteRedirect: (token: string, id: string) =>
    apiRequest<DeleteResponse>(`/admin/seo/redirects/${encodeURIComponent(id)}`, {
      method: "DELETE",
      token,
    }),
  updateProductSeo: (token: string, id: string, body: SeoMetadata) =>
    apiRequest<AdminProduct>(
      `/admin/seo/products/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        token,
        body,
      }
    ),
  updateCategorySeo: (token: string, id: string, body: SeoMetadata) =>
    apiRequest<ApiCategory>(
      `/admin/seo/categories/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        token,
        body,
      }
    ),
};
