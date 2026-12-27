# Aarot Project Memory & Architecture Guide

> Persistent workspace memory for **Aarot** (`/Users/hafiz/aarot/aarot`). Keep this file accurate whenever routes, stores, components, or backend integrations change.
> Note: `apps/web/AGENTS.md` is auto-managed by Next.js (`next dev`) — leave it untouched.

---

## 1. Project Overview & Tech Stack

Aarot is a mobile-first (`360px+`), English-only Bangladesh wholesale catalog & B2B ordering storefront with a full Owner Admin portal, wired **100% to the live Aarot Wholesale backend (`/api/v1/*`) with zero demo/seed data**.

- **Root (`package.json`):** `aarot-monorepo` proxies `dev`, `build`, `start`, `lint` to `apps/web` (`npm --prefix apps/web run ...`).
- **Web App (`apps/web/package.json`):**
  - Next.js `16.5.1` (App Router, Turbopack), React `19.3.1`, TypeScript `^5` (strict, `@/*` -> `./src/*`)
  - Tailwind CSS `4.3.3` (`@tailwindcss/turbopack`, configured in `apps/web/src/app/globals.css`)
  - Zustand `^5.1.0` (`persist` middleware), Zod `^4.6.7`, `lucide-react` `^1.89.0`
- **Env (`apps/web/.env`):**
  - `API_URL=http://localhost:4000` (server-only backend origin consumed by `/api/v1/[...path]` proxy and server-side calls; strips trailing `/api/v1` if present)
  - `NEXT_PUBLIC_SITE_URL=http://localhost:3000` (browser/metadata site origin; no conflict with `API_URL`)
  - Optional `NEXT_PUBLIC_FB_PIXEL_ID`.
- **Next Config (`apps/web/next.config.ts`):** `images.unoptimized: true` so backend/external product & banner URLs render cleanly without domain errors.

---

## 2. Design System & Visual Guardrails (`apps/web/src/app/globals.css`, `layout.tsx`)

Strict flat **80 / 15 / 5** palette and **zero drop shadows** (`* { box-shadow: none; }`):
- **80% Neutral Surfaces:** `--porcelain-100` (`#f3f5f4`), `--white` / `--color-surface` (`#ffffff`), `--line-300` (`#d9e0dd`, `1px` borders/dividers).
- **15% Text & Brand:** `--ink-900` (`#17211f`), `--slate-600` (`#5b6764`), `--green-600` (`#0e5a4f`).
- **5% Semantic Accents:**
  - `--marigold-400` (`#f2b632`): **Primary CTAs only.** Never use on badges.
  - `--brick-600` (`#b3392c`): **Errors, Out of Stock, Sale badge, Cancelled/Rejected/Suspended status only.**
- **Typography:** `Bricolage Grotesque` 800 (`h1, h2, h3, .font-price`); `Figtree` 400/600 (body/controls).
- **Formatting & Motion:** Prices formatted via `formatTk()` (uses `SiteSettings.currencySymbol` when loaded, defaulting to `"Tk"`). Animations strictly `150–200ms`. Min `44px` touch targets; focus ring `2px solid var(--green-600)`.

---

## 3. Backend API Integration (`apps/web/src/app/api/v1/[...path]/route.ts`, `src/lib/`)

### Same-Origin Proxy (`/api/v1/[...path]`)
- Forwards `GET`, `POST`, `PATCH`, `PUT`, `DELETE` (including `Authorization` header, `Content-Type`, `Accept`, query params, and request body) to `${API_URL}/api/v1/...` with `cache: "no-store"`. Returns `502` JSON if backend is unreachable.

### Typed API Client & Models (`src/lib/api-types.ts`, `src/lib/api-client.ts`)
Browser calls hit `/api/v1/*` (same-origin); server calls hit `${API_URL}/api/v1/*`. Throws `ApiError(message, status, details)`.
Mounted endpoint groups:
1. **`healthApi`**: `GET /health`
2. **`authApi`**: `POST /auth/register`, `POST /auth/login` -> `{ accessToken, user }`, `POST /auth/change-password` (Bearer, updates password and clears `mustChangePassword`)
3. **`siteSettingsApi`**: `GET /site-settings` -> `SiteSettings`
4. **`usersApi`**: `GET /users/me`, `PATCH /users/me`, `GET /users`, `GET /users/:id`, `PATCH /users/:id/status`
5. **`categoriesApi`**: `GET /categories`, `GET /categories/:id`, `POST /categories`, `PATCH /categories/:id`, `DELETE /categories/:id`
6. **`productsApi`**: `GET /products`, `GET /products/:id`, `GET /products/:id/quote?quantity=` -> `PriceQuoteResponse`
7. **`cartApi`**: `GET /cart`, `POST /cart/items`, `PATCH /cart/items/:productId`, `DELETE /cart/items/:productId`, `DELETE /cart` -> `CartResponse`
8. **`ordersApi`**: `POST /orders`, `GET /orders`, `GET /orders/:id`, `PATCH /orders/:id/cancel` -> `BuyerOrder`
9. **`adminSettingsApi`**: `GET|PATCH|PUT /admin/site-settings`
10. **`adminUsersApi`**: `GET /admin/users`, `GET|PATCH|PUT|DELETE /admin/users/:id`, `PATCH /admin/users/:id/status`
11. **`adminSellersApi`**: `POST|GET /admin/sellers`, `GET|PATCH|DELETE /admin/sellers/:id`, `GET /admin/sellers/:id/insights`, `GET|POST /admin/sellers/:id/products`, `DELETE /admin/sellers/:id/products/:productId`, `POST /admin/sellers/:id/account`, `PATCH /admin/sellers/:id/permissions`
12. **`adminCategoriesApi`**: `GET|POST /admin/categories`, `GET|PATCH|PUT|DELETE /admin/categories/:id`
13. **`adminProductsApi`**: `POST|GET /admin/products`, `GET|PATCH|PUT|DELETE /admin/products/:id`
14. **`adminOrdersApi`**: `GET /admin/orders`, `GET|PATCH|PUT|DELETE /admin/orders/:id`, `PATCH /admin/orders/:id/status`
15. **`sellerPortalApi`**: `GET /seller/me`, `GET /seller/profile`, `GET /seller/products`, `GET|PATCH /seller/products/:id`, `GET /seller/orders`
16. **`uploadsApi`**: `POST /uploads/product-image`, `POST /uploads/product-images` (multipart/form-data signed upload to Cloudinary for Admins and `canEditProducts` Sellers), `POST /uploads/banner-image` (Admin-only signed upload to `aarot/banners` on Cloudinary)
17. **`seoApi` & `adminSeoApi`**: Public `GET /seo/redirects`, `GET /seo/resolve-redirect?path=`; Admin `GET /admin/seo/overview`, `GET|POST|PATCH|DELETE /admin/seo/redirects`, `PATCH /admin/seo/products/:id`, `PATCH /admin/seo/categories/:id`
18. **`bannersApi` & `adminBannersApi`**: Public `GET /banners?placement=home_hero`; Admin `GET|POST /admin/banners`, `PATCH|DELETE /admin/banners/:id`

### Core Helpers & Mappers (`src/lib/`)
- `sectors.ts`: Defines the 3 primary storefront pillars `SECTORS` (`khaddo` -> `খাদ্য`, `bostro` -> `বস্ত্র`, `basosthan` -> `বাসস্থান`), `isSectorSlug`, `getSectorMeta`, `getSectorLabel`.
- `mappers.ts`: `mapApiCategory`, `mapApiProduct`, `resolveApiCategorySector`, `deriveStockStatus(stockQuantity, moq)`, `resolveLocalTierPrice(basePrice, tiers, quantity)`. Missing product/category images render neutral icon placeholders (`Package` / `LayoutGrid`), never demo images.
- `types.ts`: UI domain types (`OrderStatus`: `'pending' | 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled'`, `Product` with `sku`, `sector`, `unit`, `packSize`, `orderIncrement`, `pricingTiers`, `stockQuantity`, `CartItem`, `Category` with `sector`, etc.).
- `format.ts`: `formatTk`, `getStockLabel`, `buildWhatsAppUrl` (from `SiteSettings.socialLinks.whatsapp`), `formatShortDate`.
- `seo-server.ts`: Server-side `getServerSiteSettings()`, `resolveCanonicalBaseUrl()` (`SiteSettings.seo.canonicalBaseUrl` defaulting to `https://aarots.com`), and `resolveServerRedirect()` consumed by `layout.tsx`, `robots.ts`, `sitemap.ts`, page `generateMetadata`, and `src/proxy.ts`.
- `search.ts`, `analytics.ts`, `useMounted.ts`, `config.ts`. (No static `catalog.ts` or demo orders/users exist.)

---

## 4. State Management (`apps/web/src/stores/`)

1. **`useAuthStore` (`authStore.ts`, key: `aarot_auth_v2`)**
   - Persists `accessToken` (Bearer JWT) and `user` (`ApiUser`).
   - Actions: `login(email, password)`, `register(RegisterDto)`, `refreshMe()` (clears auth on 401), `updateProfile(UpdateProfileDto)`, `logout()`.
   - Selectors: `useCurrentUser()`, `useAccessToken()`, `useIsAdmin()`, `useIsSeller()`.
2. **`useAppDataStore` (`appDataStore.ts`)**
   - Starts empty (`categories: []`, `products: []`).
   - `fetchCatalog(force?)`: loads `categoriesApi.list()` + `productsApi.list({ page: 1, limit: 100 })` and maps via `mappers.ts`. Exposes `catalogLoaded`, `catalogLoading`, `catalogError`.
3. **`useCartStore` (`cartStore.ts`, key: `aarot_cart_v1`)**
   - Persists `items` locally and syncs with `/api/v1/cart` when `accessToken` is present (`syncWithBackend`, `addItem`, `updateQuantity`, `removeItem`, `clearCart`). Also holds `serverSummary` (`subtotal`, `totalSavings`, `canCheckout`, etc.).
   - Merges guest items that have valid 24-hex Mongo ObjectIds when logging in if server cart is empty.
4. **`useSiteSettingsStore` (`siteSettingsStore.ts`)**
   - Loads `GET /api/v1/site-settings` (`fetchSettings`, `setSettings`) for branding, hero/banners, announcement bar, contact/WhatsApp/social links, shipping fee, free shipping threshold, and maintenance mode.
5. **`useToastStore` (`toastStore.ts`)**: Unpersisted queue up to 3 toasts, 3000ms auto-dismiss.
6. **`useExpressStore` (`expressStore.ts`, key: `aarot_express_v1`)**: Persists `expressEnabled` and `userLocation` (`latitude`, `longitude`, `formattedAddress`) for the 40 km nearby-seller Express toggle in the navbar (`Header.tsx` + `/api/geocode`).

---

## 5. Routes & How Each Feature Works

### Storefront (`apps/web/src/app/(storefront)/` + `components/storefront/`)
- **`StorefrontShell.tsx`:** Fetches `siteSettings` & catalog on mount, syncs backend cart when `accessToken` is set, mounts `<AnalyticsScripts />` (GA4, GTM, and Meta Pixel from live `SiteSettings.seo`), renders announcement bar, maintenance gate (if `maintenanceMode`), `Header` (on `< md` mobile top bar shows only hamburger menu + brand + circular profile avatar; Express toggle sits beside the mobile search bar and Track Order/Help remain in the drawer), `Footer`, `FloatingActions` (bottom-right floating Cart CTA with live badge on `< md` mobile, plus WhatsApp button when configured and scroll-to-top), `CartDrawer`, `ToastContainer`.
- **`/` (`HomeClient.tsx` + `HeroSlider.tsx`):** Displays the real-time Promotional Banner spot (`GET /api/v1/banners?placement=home_hero`, auto-refreshed on focus/visibility/interval), the 3 concise primary pillar cards (`খাদ্য` `/sector/khaddo`, `বস্ত্র` `/sector/bostro`, `বাসস্থান` `/sector/basosthan`), Express status strip when active, and the live wholesale products grid (or filters nearby sellers via `GET /api/v1/products?lat=&lng=&radiusKm=40` when Express is active).
- **`/sector/[slug]` (`sector/[slug]/page.tsx` + `SectorPageClient.tsx`):** Designated page for `খাদ্য` (`khaddo`), `বস্ত্র` (`bostro`), or `বাসস্থান` (`basosthan`). Shows the 3-pillar switcher, clickable categories for that sector on top (syncing `?category=` URL param), and dynamically filters/fetches the products below when a category is clicked.
- **`/category/[slug]` (`category/[slug]/page.tsx` + `CategoryListingClient.tsx`) & `/search` (`SearchResultsClient.tsx`):** Server metadata queries `categoriesApi.list()`; client views show skeletons until `catalogLoaded` and filter/sort/search live backend items.
- **`/product/[slug]` (`product/[slug]/page.tsx` + `ProductDetailClient.tsx`):** Server metadata & JSON-LD query `productsApi.getById` / `productsApi.list`; client fetches live product + `GET /api/v1/products/:id/quote?quantity=`, displays pricing tiers table, MOQ + `orderIncrement` stepper, and adds to cart.
- **`/cart` & `CartDrawer.tsx`:** Respects `minOrderQty`, `orderIncrement`, `stockQuantity`, and displays server `totalSavings` & `SiteSettings.defaultShippingFee`.
- **`/checkout` (`CheckoutClient.tsx`):** Requires buyer authentication (`accessToken`), pre-fills `currentUser.shippingAddress`, requires selecting a payment method (`bkash`, `nagad`, or `cash_on_delivery` — with sender number & TrxID required for MFS, and bKash advance payment to `SiteSettings.codAdvanceBkashNumber` required when COD order items have `codAdvancePercent > 0`), propagates `isExpress` from Express toggle / cart items onto the order, submits `POST /api/v1/orders`, clears local and backend cart, and redirects to `/order-confirmation/[id]`.
- **`/order-confirmation/[code]` (`OrderConfirmationClient.tsx`):** Fetches `GET /api/v1/orders/:id` and displays order summary + optional WhatsApp share CTA (when `settings.socialLinks.whatsapp` is configured).
- **`/order-lookup` (`OrderLookupClient.tsx`):** Authenticated lookup via `GET /api/v1/orders/:id` (for ObjectId) or `GET /api/v1/orders?search=` + `PATCH /api/v1/orders/:id/cancel` for `pending`/`confirmed` orders.
- **`/help` (`help/page.tsx`):** Dynamic server component (`force-dynamic`) reading `siteSettingsApi.get()` for shipping fees, `aboutUs`, `termsAndConditions`, `privacyPolicy`, and contact/social details.
- **`/account/login`, `/account/signup`, `/account`:** Wired to `authApi.login`, `authApi.register`, `usersApi.getMe`, `usersApi.updateMe`, `ordersApi.list`, and `ordersApi.cancel`.
- **`robots.ts`, `sitemap.ts`, `proxy.ts`, & `not-found.tsx`:** `robots.ts` and `sitemap.ts` (`force-dynamic`) read live `SiteSettings.seo`, `categoriesApi.list()`, and `productsApi.list()` (filtering out `noIndex` entities and resolving `canonicalBaseUrl`); `src/proxy.ts` enforces active 301/302/307/308 `SeoRedirect` rules via `resolveServerRedirect`; `not-found.tsx` reads live categories from `useAppDataStore`.

### Admin Portal (`apps/web/src/app/(admin)/admin/`)
Requires `accessToken` + `user.role === "admin"`. There is no dedicated `/admin/login` route — admins sign in through the default `/account/login` form, which verifies role and redirects admins to `/admin/orders` (unauthenticated/non-admin visits to `/admin/*` are redirected to `/account/login`). Protected pages wrap content inside a responsive sticky left sidebar layout (`layout.tsx`, collapsible `252px` / `76px` on desktop `lg+` and slide-out left drawer on `< lg`) with grouped links (`Catalog & Operations`, `Growth & Platform`), active admin profile footer, and storefront shortcut:
- **`/admin/orders`:** Uses `adminOrdersApi` (`list`, `updateStatus`, `remove`), filterable by status/search, with CSV export and dispatch list copy.
- **`/admin/products` & `/admin/products/[id]`:** Uses `adminProductsApi` (`list`, `getById`, `create`, `patch`, `remove`), `adminCategoriesApi.list`, `adminSellersApi.list`, and `ProductImageUploader` (Cloudinary upload via `uploadsApi`). Structured 4-step editor: (1) Section (`খাদ্য`/`বস্ত্র`/`বাসস্থান`) -> filtered Category, (2) SKU, unit, packSize, MOQ, orderIncrement, basePrice, optional `codAdvancePercent` (0–100%), pricingTiers (`minQty:maxQty:unitPrice`), stockQuantity, images (Cloudinary uploads), tags, (3) admin-only `seller`, `sellerSku`, `costPrice`, `internalNotes`, and (4) `SeoMetadataFields` (`metaTitle`, `metaDescription`, `focusKeyword`, `keywords`, `ogImage`, `canonicalUrl`, `noIndex`/`noFollow`).
- **`/admin/categories`:** Interactive section KPI cards (`খাদ্য`, `বস্ত্র`, `বাসস্থান`), search/status/hierarchy filters, Grouped-by-Section / Table view toggle, inline storefront visibility toggle, and a spacious slide-over editor `Drawer` (section switcher, filtered parent category, and `SeoMetadataFields`) via `adminCategoriesApi`.
- **`/admin/sellers` & `/admin/sellers/[id]`:** KPI summary cards, search/filter pills, Cards/Table view toggle, inline active toggle, and spacious slide-over editor `Drawer` with full-width `OsmLocationPicker` via `adminSellersApi`; clicking a seller opens `/admin/sellers/[id]` featuring a decorated profile header + inline profile/map drawers, 4-card insights strip, and interactive workspace tabs (`Assigned Products`, `Orders History`, `Portal Account & Permissions`).
- **`/admin/users`:** List/filter/search users, update `buyerStatus` (`pending`/`approved`/`rejected`/`suspended`), update `role`, delete users via `adminUsersApi`.
- **`/admin/banners`:** Upload single or multiple campaign banner slides directly to Cloudinary (`POST /uploads/banner-image` & `POST /uploads/banner-images`), reorder slides, configure title, subtitle, CTA label, destination link, sort order, schedule dates, and live publish/pause toggles via `adminBannersApi`.
- **`/admin/seo`:** Full SEO Control Center with 5 tabs — Live SEO Health Audit & Duplicate Meta Detector (with inline Quick Edit modal for products/categories via `adminSeoApi`), Global Meta & Live Google SERP / Social OG Card Previews (with Cloudinary OG upload via `uploadsApi`), Search Verification (`googleSiteVerification`, Bing, Yandex, Pinterest) & Analytics/Pixels (GA4, GTM, Meta Pixel), Schema.org Organization/WholesaleStore JSON-LD + `robots.txt` & `sitemap.xml` controls, and 301/302/307/308 URL Redirects Manager.
- **`/admin/settings`:** Load/save `SiteSettings` (including `codAdvanceBkashNumber` for COD advance payments and `expressDeliveryFee` for Express checkout) via `adminSettingsApi` (`get`, `patch`) and sync `useSiteSettingsStore`.

### Seller Portal (`apps/web/src/app/(seller)/seller/`)
Requires `accessToken` + `user.role === "seller"` (created by Admin on `/admin/sellers/[id]`):
- **`/seller/login`, `/account/login`, & `/seller/change-password`:** Authenticates via `POST /auth/login` and redirects `role === "seller"` to `/seller` (or `/seller/change-password` on first login when `mustChangePassword === true`; Seller Portal routes & backend `/seller/*` operations stay locked until password is updated via `POST /auth/change-password`).
- **`/seller`:** Seller dashboard displaying `SellerInsights` (with seller location + Google Maps link, per-product `orderCount` / `unitsOrdered`, and itemized recent orders) and `canEditProducts` permission status via `GET /seller/me`.
- **`/seller/products` & `/seller/products/[id]`:** Lists seller's assigned products (`GET /seller/products`, including `orderCount` & `unitsOrdered`) and allows updating product details (`PATCH /seller/products/:id`) only when `canEditProducts` permission is granted by Admin.
- **`/seller/orders`:** Lists orders containing the seller's products (`GET /seller/orders`).
