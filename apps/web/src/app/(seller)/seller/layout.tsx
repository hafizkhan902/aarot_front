"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Package,
  ShoppingBag,
} from "lucide-react";
import { SITE_CONFIG } from "@/lib/config";
import { useAuthStore, useCurrentUser, useIsSeller } from "@/stores/authStore";
import { useMounted } from "@/lib/useMounted";
import { ToastContainer } from "@/components/ui/Toast";

const SELLER_NAV = [
  { href: "/seller", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/seller/products", label: "Products", icon: Package, exact: false },
  { href: "/seller/orders", label: "Orders", icon: ShoppingBag, exact: false },
] as const;

export default function SellerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const hydrated = useMounted();
  const isSeller = useIsSeller();
  const currentUser = useCurrentUser();
  const logout = useAuthStore((s) => s.logout);

  const isLoginPage = pathname === "/seller/login";
  const isChangePasswordPage = pathname === "/seller/change-password";
  const mustChangePassword = Boolean(currentUser?.mustChangePassword);

  useEffect(() => {
    if (!hydrated || !isSeller) return;
    if (mustChangePassword && !isChangePasswordPage && !isLoginPage) {
      router.replace("/seller/change-password");
    }
  }, [
    hydrated,
    isSeller,
    mustChangePassword,
    isChangePasswordPage,
    isLoginPage,
    router,
  ]);

  return (
    <div className="flex min-h-dvh flex-col bg-porcelain-100">
      {!isLoginPage && hydrated && isSeller ? (
        <header className="sticky top-0 z-30 border-b border-green-600 bg-green-600 text-white">
          <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-5 lg:px-6">
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/seller"
                className="font-display text-[20px] font-extrabold text-white"
              >
                <span>{SITE_CONFIG.name.toLowerCase()}</span>
                <span className="text-marigold-400" aria-hidden="true">
                  .
                </span>{" "}
                <span className="font-sans text-[13px] font-semibold text-white/85">
                  Seller
                </span>
              </Link>

              {!mustChangePassword ? (
                <nav aria-label="Seller sections" className="flex flex-wrap items-center gap-1">
                  {SELLER_NAV.map((item) => {
                    const Icon = item.icon;
                    const active = item.exact
                      ? pathname === item.href
                      : pathname.startsWith(item.href);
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
              ) : null}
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
                  router.push("/seller/login");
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

      <main className="flex-1">
        {hydrated &&
        isSeller &&
        mustChangePassword &&
        !isChangePasswordPage &&
        !isLoginPage
          ? null
          : children}
      </main>
      <ToastContainer />
    </div>
  );
}
