"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ExternalLink,
  FolderTree,
  Globe,
  LogOut,
  Package,
  Settings,
  ShoppingBag,
  Store,
  Users,
} from "lucide-react";
import { SITE_CONFIG } from "@/lib/config";
import { useAuthStore, useIsAdmin } from "@/stores/authStore";
import { useMounted } from "@/lib/useMounted";
import { ToastContainer } from "@/components/ui/Toast";

const ADMIN_NAV = [
  { href: "/admin/orders", label: "Orders", icon: ShoppingBag },
  { href: "/admin/products", label: "Products", icon: Package },
  { href: "/admin/categories", label: "Categories", icon: FolderTree },
  { href: "/admin/sellers", label: "Sellers", icon: Store },
  { href: "/admin/users", label: "Users", icon: Users },
  { href: "/admin/seo", label: "SEO", icon: Globe },
  { href: "/admin/settings", label: "Settings", icon: Settings },
] as const;

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const hydrated = useMounted();
  const isAdmin = useIsAdmin();
  const logout = useAuthStore((s) => s.logout);

  const isLoginPage = pathname === "/admin/login";

  return (
    <div className="flex min-h-dvh flex-col bg-porcelain-100">
      {!isLoginPage && hydrated && isAdmin ? (
        <header className="sticky top-0 z-30 border-b border-green-600 bg-green-600 text-white">
          <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-5 lg:px-6">
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/admin/orders"
                className="font-display text-[20px] font-extrabold text-white"
              >
                <span>{SITE_CONFIG.name.toLowerCase()}</span>
                <span className="text-marigold-400" aria-hidden="true">
                  .
                </span>{" "}
                <span className="font-sans text-[13px] font-semibold text-white/85">
                  Admin
                </span>
              </Link>

              <nav aria-label="Admin sections" className="flex flex-wrap items-center gap-1">
                {ADMIN_NAV.map((item) => {
                  const Icon = item.icon;
                  const active = pathname.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={[
                        "inline-flex min-h-[38px] items-center gap-1.5 rounded-[8px] px-2.5 text-[13px] font-semibold",
                        active
                          ? "bg-white text-green-600"
                          : "text-white hover:bg-white/10",
                      ].join(" ")}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      {item.label}
                    </Link>
                  );
                })}
              </nav>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href="/"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[8px] border border-white/25 px-3 text-[13px] font-semibold text-white hover:bg-white/10"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                Storefront
              </Link>
              <button
                type="button"
                onClick={() => {
                  logout();
                  router.push("/admin/login");
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[8px] px-3 text-[13px] font-semibold text-white hover:bg-white/10 cursor-pointer"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Sign out
              </button>
            </div>
          </div>
        </header>
      ) : null}

      <main className="flex-1">{children}</main>
      <ToastContainer />
    </div>
  );
}
