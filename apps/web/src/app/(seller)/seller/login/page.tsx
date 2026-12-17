"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuthStore, useCurrentUser } from "@/stores/authStore";
import { useToastStore } from "@/stores/toastStore";
import { useMounted } from "@/lib/useMounted";
import { SITE_CONFIG } from "@/lib/config";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

export default function SellerLoginPage() {
  const router = useRouter();
  const hydrated = useMounted();
  const currentUser = useCurrentUser();
  const login = useAuthStore((s) => s.login);
  const logout = useAuthStore((s) => s.logout);
  const loading = useAuthStore((s) => s.loading);
  const showToast = useToastStore((s) => s.showToast);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (hydrated && currentUser?.role === "seller") {
      router.replace(
        currentUser.mustChangePassword ? "/seller/change-password" : "/seller"
      );
    }
  }, [hydrated, currentUser, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const result = await login(email, password);
    if (!result.ok || !result.user) {
      setError(result.error || "Invalid email or password.");
      return;
    }
    if (result.user.role !== "seller") {
      logout();
      setError("This account does not have Seller portal access.");
      return;
    }
    if (result.user.mustChangePassword) {
      showToast("Please set your new password to continue");
      router.push("/seller/change-password");
      return;
    }
    showToast(`Signed in as ${result.user.fullName}`);
    router.push("/seller");
  };

  return (
    <div className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="w-full max-w-[420px] rounded-[12px] border border-line-300 bg-surface p-6 sm:p-8">
        <p className="font-display text-[24px] font-extrabold text-green-600">
          <span>{SITE_CONFIG.name.toLowerCase()}</span>
          <span className="text-marigold-400" aria-hidden="true">
            .
          </span>{" "}
          seller
        </p>
        <h1 className="mt-2 text-[24px] text-ink-900">Seller sign in</h1>
        <p className="mt-1 text-[14px] text-slate-600">
          Sign in with the credentials created for your supplier profile by the
          Admin.
        </p>

        {error ? (
          <div
            role="alert"
            className="mt-4 rounded-[8px] border border-brick-600 bg-porcelain-100 p-3 text-[13px] font-semibold text-brick-600"
          >
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-4">
          <Input
            id="seller-login-email"
            label="Seller email"
            type="email"
            required
            placeholder="seller@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Input
            id="seller-login-password"
            label="Password"
            type="password"
            required
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <Button type="submit" variant="primary" fullWidth isLoading={loading}>
            Sign in to Seller Portal
          </Button>
        </form>

        <Link
          href="/"
          className="mt-5 block text-center text-[14px] font-semibold text-green-600 hover:underline"
        >
          ← Back to Storefront
        </Link>
      </div>
    </div>
  );
}
