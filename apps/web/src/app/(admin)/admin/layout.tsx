"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ChevronRight,
  ExternalLink,
  FolderTree,
  Globe,
  Images,
  LogOut,
  Menu,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShoppingBag,
  Store,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { SITE_CONFIG } from "@/lib/config";
import {
  useAuthStore,
  useCurrentUser,
  useIsAdmin,
} from "@/stores/authStore";
import { useMounted } from "@/lib/useMounted";
import { ToastContainer } from "@/components/ui/Toast";

interface AdminNavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

const ADMIN_NAV_GROUPS: ReadonlyArray<{
  title: string;
  items: readonly AdminNavItem[];
}> = [
  {
    title: "Catalog & Operations",
    items: [
      { href: "/admin/orders", label: "Orders", icon: ShoppingBag },
      { href: "/admin/products", label: "Products", icon: Package },
      { href: "/admin/categories", label: "Categories", icon: FolderTree },
      { href: "/admin/sellers", label: "Sellers", icon: Store },
      { href: "/admin/users", label: "Users", icon: Users },
    ],
  },
  {
    title: "Growth & Platform",
    items: [
      { href: "/admin/banners", label: "Banners", icon: Images },
      { href: "/admin/seo", label: "SEO Tools", icon: Globe },
      { href: "/admin/settings", label: "Settings", icon: Settings },
    ],
  },
];

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const hydrated = useMounted();
  const isAdmin = useIsAdmin();
  const currentUser = useCurrentUser();
  const logout = useAuthStore((s) => s.logout);

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const isLoginPage = pathname === "/admin/login";
  const showSidebar = !isLoginPage && hydrated && isAdmin;

  const activeLabel =
    ADMIN_NAV_GROUPS.flatMap((g) => g.items).find((item) =>
      pathname.startsWith(item.href)
    )?.label ?? "Admin";

  const userInitials = currentUser?.fullName
    ? currentUser.fullName
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0])
        .join("")
        .toUpperCase()
    : "AD";

  const handleSignOut = () => {
    setMobileOpen(false);
    logout();
    router.push("/admin/login");
  };

  if (!showSidebar) {
    return (
      <div className="flex min-h-dvh flex-col bg-porcelain-100">
        <main className="flex-1">{children}</main>
        <ToastContainer />
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-porcelain-100 lg:flex-row">
      {/* Desktop Sticky Left Sidebar */}
      <aside
        aria-label="Admin sidebar navigation"
        className={[
          "sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-line-300 bg-surface transition-[width] duration-200 ease-out lg:flex",
          collapsed ? "w-[76px]" : "w-[252px]",
        ].join(" ")}
      >
        {/* Brand Header + Collapse Toggle */}
        <div
          className={[
            "flex h-[64px] shrink-0 items-center border-b border-line-300 px-3.5",
            collapsed ? "justify-center" : "justify-between gap-2",
          ].join(" ")}
        >
          {!collapsed ? (
            <Link
              href="/admin/orders"
              className="flex min-w-0 items-center gap-2 rounded-[8px] px-1 py-1"
            >
              <span className="font-display text-[22px] font-extrabold leading-none tracking-tight text-green-600">
                {SITE_CONFIG.name.toLowerCase()}
                <span className="text-marigold-400" aria-hidden="true">
                  .
                </span>
              </span>
              <span className="rounded-[6px] border border-green-600/20 bg-green-600/10 px-1.5 py-0.5 text-[11px] font-semibold leading-none text-green-600">
                Admin
              </span>
            </Link>
          ) : null}

          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] border border-line-300 bg-porcelain-100 text-ink-900 transition-colors duration-150 hover:border-green-600 hover:text-green-600 cursor-pointer"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Navigation Groups */}
        <nav
          aria-label="Admin sections"
          className="flex-1 overflow-y-auto px-2.5 py-4"
        >
          <div className="flex flex-col gap-5">
            {ADMIN_NAV_GROUPS.map((group) => (
              <div key={group.title}>
                {!collapsed ? (
                  <p className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                    {group.title}
                  </p>
                ) : (
                  <div
                    className="mx-2 mb-2 h-px bg-line-300"
                    aria-hidden="true"
                  />
                )}
                <ul className="flex flex-col gap-1">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = pathname.startsWith(item.href);
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          title={collapsed ? item.label : undefined}
                          aria-current={active ? "page" : undefined}
                          className={[
                            "group flex min-h-[42px] items-center rounded-[8px] text-[14px] font-semibold transition-colors duration-150",
                            collapsed
                              ? "justify-center px-0"
                              : "justify-between px-3",
                            active
                              ? "bg-green-600 text-white"
                              : "text-ink-900 hover:bg-porcelain-100 hover:text-green-600",
                          ].join(" ")}
                        >
                          <span
                            className={[
                              "flex items-center",
                              collapsed ? "justify-center" : "gap-2.5",
                            ].join(" ")}
                          >
                            <Icon
                              className={[
                                "h-[18px] w-[18px] shrink-0 transition-colors duration-150",
                                active
                                  ? "text-white"
                                  : "text-slate-600 group-hover:text-green-600",
                              ].join(" ")}
                              aria-hidden="true"
                            />
                            {!collapsed ? <span>{item.label}</span> : null}
                          </span>
                          {!collapsed && active ? (
                            <ChevronRight
                              className="h-4 w-4 shrink-0 text-white/80"
                              aria-hidden="true"
                            />
                          ) : null}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </nav>

        {/* Sidebar Footer: Profile + Quick Actions */}
        <div className="shrink-0 border-t border-line-300 p-2.5">
          {!collapsed && currentUser ? (
            <div className="mb-2 flex items-center gap-2.5 rounded-[8px] border border-line-300 bg-porcelain-100 px-2.5 py-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-green-600 text-[12px] font-bold text-white">
                {userInitials}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-semibold text-ink-900">
                  {currentUser.fullName}
                </p>
                <p className="truncate text-[11px] text-slate-600">
                  {currentUser.email}
                </p>
              </div>
            </div>
          ) : null}

          <div className="flex flex-col gap-1">
            <Link
              href="/"
              title={collapsed ? "View Storefront" : undefined}
              className={[
                "flex min-h-[40px] items-center rounded-[8px] border border-line-300 bg-surface text-[13px] font-semibold text-ink-900 transition-colors duration-150 hover:border-green-600 hover:text-green-600",
                collapsed ? "justify-center px-0" : "gap-2.5 px-3",
              ].join(" ")}
            >
              <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
              {!collapsed ? <span>Storefront</span> : null}
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              title={collapsed ? "Sign out" : undefined}
              className={[
                "flex min-h-[40px] items-center rounded-[8px] border border-line-300 bg-porcelain-100 text-[13px] font-semibold text-ink-900 transition-colors duration-150 hover:border-brick-600 hover:text-brick-600 cursor-pointer",
                collapsed ? "justify-center px-0" : "gap-2.5 px-3",
              ].join(" ")}
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
              {!collapsed ? <span>Sign out</span> : null}
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Compact Top Bar + Slide-Out Sidebar Drawer */}
      <header className="sticky top-0 z-30 flex h-[58px] items-center justify-between gap-3 border-b border-line-300 bg-surface px-4 lg:hidden">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open admin navigation sidebar"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] border border-line-300 bg-porcelain-100 text-ink-900 hover:border-green-600 cursor-pointer"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
          <Link
            href="/admin/orders"
            className="font-display text-[20px] font-extrabold leading-none tracking-tight text-green-600"
          >
            {SITE_CONFIG.name.toLowerCase()}
            <span className="text-marigold-400" aria-hidden="true">
              .
            </span>
          </Link>
          <span className="truncate rounded-[6px] border border-line-300 bg-porcelain-100 px-2 py-0.5 text-[12px] font-semibold text-ink-900">
            {activeLabel}
          </span>
        </div>

        <Link
          href="/"
          className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-[8px] border border-line-300 bg-porcelain-100 px-2.5 text-[12px] font-semibold text-ink-900 hover:border-green-600 hover:text-green-600"
        >
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Storefront</span>
        </Link>
      </header>

      {/* Mobile Left Drawer Overlay */}
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Admin navigation menu"
        >
          <div
            className="fixed inset-0 bg-ink-900/50 animate-fade-in"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-[272px] max-w-[84vw] flex-col border-r border-line-300 bg-surface animate-slide-left">
            <div className="flex h-[58px] items-center justify-between border-b border-line-300 px-4">
              <div className="flex items-center gap-2">
                <span className="font-display text-[22px] font-extrabold leading-none text-green-600">
                  {SITE_CONFIG.name.toLowerCase()}
                  <span className="text-marigold-400" aria-hidden="true">
                    .
                  </span>
                </span>
                <span className="rounded-[6px] border border-green-600/20 bg-green-600/10 px-1.5 py-0.5 text-[11px] font-semibold text-green-600">
                  Admin
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close admin sidebar"
                className="flex h-9 w-9 items-center justify-center rounded-[8px] border border-line-300 bg-porcelain-100 text-ink-900 cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <nav
              aria-label="Mobile admin sections"
              className="flex-1 overflow-y-auto px-3 py-4"
            >
              <div className="flex flex-col gap-5">
                {ADMIN_NAV_GROUPS.map((group) => (
                  <div key={group.title}>
                    <p className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                      {group.title}
                    </p>
                    <ul className="flex flex-col gap-1">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const active = pathname.startsWith(item.href);
                        return (
                          <li key={item.href}>
                            <Link
                              href={item.href}
                              onClick={() => setMobileOpen(false)}
                              aria-current={active ? "page" : undefined}
                              className={[
                                "flex min-h-[44px] items-center justify-between rounded-[8px] px-3 text-[14px] font-semibold transition-colors duration-150",
                                active
                                  ? "bg-green-600 text-white"
                                  : "text-ink-900 hover:bg-porcelain-100 hover:text-green-600",
                              ].join(" ")}
                            >
                              <span className="flex items-center gap-2.5">
                                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                                <span>{item.label}</span>
                              </span>
                              {active ? (
                                <ChevronRight className="h-4 w-4 text-white/80" aria-hidden="true" />
                              ) : null}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            </nav>

            <div className="border-t border-line-300 p-3">
              {currentUser ? (
                <div className="mb-2.5 flex items-center gap-2.5 rounded-[8px] border border-line-300 bg-porcelain-100 px-3 py-2">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-green-600 text-[12px] font-bold text-white">
                    {userInitials}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold text-ink-900">
                      {currentUser.fullName}
                    </p>
                    <p className="truncate text-[11px] text-slate-600">
                      {currentUser.email}
                    </p>
                  </div>
                </div>
              ) : null}
              <button
                type="button"
                onClick={handleSignOut}
                className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-[8px] border border-line-300 bg-porcelain-100 text-[13px] font-semibold text-ink-900 hover:border-brick-600 hover:text-brick-600 cursor-pointer"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Sign out
              </button>
            </div>
          </aside>
        </div>
      ) : null}

      {/* Main Content Area */}
      <main className="min-w-0 flex-1">{children}</main>
      <ToastContainer />
    </div>
  );
}
