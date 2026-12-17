"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { KeyRound } from "lucide-react";
import {
  useAccessToken,
  useAuthStore,
  useCurrentUser,
  useIsSeller,
} from "@/stores/authStore";
import { useToastStore } from "@/stores/toastStore";
import { useMounted } from "@/lib/useMounted";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

export default function SellerChangePasswordPage() {
  const router = useRouter();
  const hydrated = useMounted();
  const accessToken = useAccessToken();
  const isSeller = useIsSeller();
  const currentUser = useCurrentUser();
  const changePassword = useAuthStore((s) => s.changePassword);
  const loading = useAuthStore((s) => s.loading);
  const showToast = useToastStore((s) => s.showToast);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!hydrated) return;
    if (!accessToken || !isSeller) {
      router.replace("/seller/login");
    }
  }, [hydrated, accessToken, isSeller, router]);

  if (!hydrated || !accessToken || !isSeller || !currentUser) {
    return null;
  }

  const isForced = Boolean(currentUser.mustChangePassword);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (newPassword.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("New password and confirm password do not match.");
      return;
    }

    const res = await changePassword(newPassword, confirmPassword);
    if (!res.ok) {
      setError(res.error || "Could not update password.");
      return;
    }

    showToast("Password updated. You can now operate your Seller Portal.");
    router.replace("/seller");
  };

  return (
    <div className="flex min-h-[calc(100dvh-70px)] items-center justify-center px-4 py-10">
      <div className="w-full max-w-[420px] rounded-[12px] border border-line-300 bg-surface p-6 sm:p-8">
        <div className="flex h-11 w-11 items-center justify-center rounded-[10px] border border-green-600 bg-porcelain-100 text-green-600">
          <KeyRound className="h-5 w-5" aria-hidden="true" />
        </div>

        <h1 className="mt-4 text-[24px] leading-tight text-ink-900">
          {isForced ? "Set your new password" : "Change password"}
        </h1>
        <p className="mt-1 text-[14px] text-slate-600">
          {isForced ? (
            <>
              First-time sign-in for{" "}
              <strong className="text-ink-900">{currentUser.email}</strong>.
              Please change your initial password before accessing your Seller
              Portal.
            </>
          ) : (
            <>
              Update the sign-in password for{" "}
              <strong className="text-ink-900">{currentUser.email}</strong>.
            </>
          )}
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
            id="seller-new-password"
            label="Enter new password"
            type="password"
            required
            minLength={8}
            placeholder="Minimum 8 characters"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
          <Input
            id="seller-confirm-password"
            label="Confirm password"
            type="password"
            required
            minLength={8}
            placeholder="Re-enter new password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />
          <Button type="submit" variant="primary" fullWidth isLoading={loading}>
            {isForced ? "Save Password & Continue" : "Update Password"}
          </Button>
        </form>

        {!isForced ? (
          <Link
            href="/seller"
            className="mt-5 block text-center text-[14px] font-semibold text-green-600 hover:underline"
          >
            ← Back to Seller Profile
          </Link>
        ) : null}
      </div>
    </div>
  );
}
