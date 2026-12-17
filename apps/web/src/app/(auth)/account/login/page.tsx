"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { useAuthStore, useCurrentUser } from "@/stores/authStore";
import { useCartStore } from "@/stores/cartStore";
import { useToastStore } from "@/stores/toastStore";
import { useMounted } from "@/lib/useMounted";
import { SITE_CONFIG } from "@/lib/config";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

export default function CustomerLoginPage() {
  const router = useRouter();
  const login = useAuthStore((s) => s.login);
  const loading = useAuthStore((s) => s.loading);
  const syncWithBackend = useCartStore((s) => s.syncWithBackend);
  const hydrated = useMounted();
  const currentUser = useCurrentUser();
  const showToast = useToastStore((s) => s.showToast);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (hydrated && currentUser) {
      if (currentUser.role === "admin") router.replace("/admin/orders");
      else if (currentUser.role === "seller") {
        router.replace(
          currentUser.mustChangePassword ? "/seller/change-password" : "/seller"
        );
      } else router.replace("/account");
    }
  }, [hydrated, currentUser, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }

    setError("");
    const result = await login(email, password);
    if (!result.ok || !result.user) {
      setError(result.error || "Sign in failed.");
      return;
    }

    if (result.user.role === "buyer") {
      await syncWithBackend();
    }
    showToast(`Signed in as ${result.user.fullName}`);
    if (result.user.role === "admin") router.push("/admin/orders");
    else if (result.user.role === "seller") {
      router.push(
        result.user.mustChangePassword ? "/seller/change-password" : "/seller"
      );
    } else router.push("/account");
  };

  return (
    <div className="mx-auto w-full max-w-[440px]">
      <div className="rounded-[12px] border border-line-300 bg-surface p-6 sm:p-8">
        <div className="text-center">
          <Link
            href="/"
            aria-label="Go to Aarot home page"
            className="inline-flex items-baseline font-display text-[48px] font-extrabold leading-none tracking-tight text-green-600 transition-opacity duration-150 hover:opacity-90 sm:text-[54px]"
          >
            <span>{SITE_CONFIG.name.toLowerCase()}</span>
            <span className="text-marigold-400" aria-hidden="true">
              .
            </span>
          </Link>

          <h1 className="mt-4 text-[24px] leading-tight text-ink-900 sm:text-[26px]">
            Sign In
          </h1>
          <p className="mt-1.5 text-[14px] text-slate-600">
            Sign in with your wholesale buyer or admin account.
          </p>
        </div>

        {error ? (
          <div
            role="alert"
            className="mt-5 rounded-[8px] border border-brick-600 bg-porcelain-100 p-3 text-[13px] font-semibold text-brick-600"
          >
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} noValidate className="mt-6 flex flex-col gap-4">
          <Input
            id="login-email"
            label="Email address"
            type="email"
            required
            autoComplete="email"
            placeholder="buyer@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="login-password"
              className="text-[14px] font-semibold text-ink-900"
            >
              Password
              <span className="ml-0.5 text-brick-600" aria-hidden="true">
                *
              </span>
            </label>
            <div className="relative">
              <input
                id="login-password"
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="min-h-[44px] w-full rounded-[8px] border border-line-300 bg-surface pl-3.5 pr-12 text-[16px] text-ink-900 placeholder:text-slate-600/80 focus:border-green-600"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-1 top-1/2 flex h-[38px] w-[38px] -translate-y-1/2 items-center justify-center rounded-[6px] text-slate-600 hover:bg-porcelain-100 hover:text-ink-900 cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <Button
            type="submit"
            variant="primary"
            fullWidth
            isLoading={loading}
            className="mt-1"
          >
            Sign In
          </Button>
        </form>

        <p className="mt-5 text-center text-[14px] text-slate-600">
          New wholesale buyer?{" "}
          <Link
            href="/account/signup"
            className="font-semibold text-green-600 hover:underline"
          >
            Register buyer account
          </Link>
        </p>

        <p className="mt-2 text-center text-[13px] text-slate-600">
          <Link href="/admin/login" className="text-green-600 hover:underline">
            Admin portal sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
