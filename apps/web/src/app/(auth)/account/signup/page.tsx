"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { useAuthStore, useCurrentUser } from "@/stores/authStore";
import { useCartStore } from "@/stores/cartStore";
import { useToastStore } from "@/stores/toastStore";
import { useMounted } from "@/lib/useMounted";
import { SITE_CONFIG } from "@/lib/config";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

const signUpSchema = z
  .object({
    fullName: z.string().trim().min(2, "Enter your full name.").max(100),
    companyName: z.string().trim().min(2, "Enter your business/company name.").max(120),
    email: z.string().trim().email("Enter a valid email address."),
    phone: z.string().trim().optional(),
    taxId: z.string().trim().optional(),
    password: z.string().min(8, "Password must be at least 8 characters."),
    confirmPassword: z.string(),
    street: z.string().trim().optional(),
    city: z.string().trim().optional(),
    state: z.string().trim().optional(),
    postalCode: z.string().trim().optional(),
    country: z.string().trim().optional(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

type SignUpErrors = Partial<
  Record<
    | "fullName"
    | "companyName"
    | "email"
    | "phone"
    | "taxId"
    | "password"
    | "confirmPassword",
    string
  >
>;

export default function CustomerSignUpPage() {
  const router = useRouter();
  const register = useAuthStore((s) => s.register);
  const loading = useAuthStore((s) => s.loading);
  const syncWithBackend = useCartStore((s) => s.syncWithBackend);
  const hydrated = useMounted();
  const currentUser = useCurrentUser();
  const showToast = useToastStore((s) => s.showToast);

  const [fullName, setFullName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [taxId, setTaxId] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [street, setStreet] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [country, setCountry] = useState("Bangladesh");
  const [errors, setErrors] = useState<SignUpErrors>({});
  const [formError, setFormError] = useState("");

  useEffect(() => {
    if (hydrated && currentUser) {
      router.replace("/account");
    }
  }, [hydrated, currentUser, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");

    const parsed = signUpSchema.safeParse({
      fullName,
      companyName,
      email,
      phone,
      taxId,
      password,
      confirmPassword,
      street,
      city,
      state,
      postalCode,
      country,
    });

    if (!parsed.success) {
      const next: SignUpErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof SignUpErrors;
        if (key && !next[key]) next[key] = issue.message;
      }
      setErrors(next);
      return;
    }

    setErrors({});
    const d = parsed.data;
    const hasAddress = Boolean(d.street && d.city && d.postalCode && d.country);

    const result = await register({
      email: d.email,
      password: d.password,
      fullName: d.fullName,
      companyName: d.companyName,
      ...(d.taxId ? { taxId: d.taxId } : {}),
      ...(d.phone ? { phone: d.phone } : {}),
      ...(hasAddress
        ? {
            shippingAddress: {
              street: d.street!,
              city: d.city!,
              ...(d.state ? { state: d.state } : {}),
              postalCode: d.postalCode!,
              country: d.country!,
            },
          }
        : {}),
    });

    if (!result.ok) {
      setFormError(result.error || "Could not create buyer account.");
      return;
    }

    await syncWithBackend();
    showToast("Buyer account created");
    router.push("/account");
  };

  return (
    <div className="mx-auto w-full max-w-[540px]">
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
            Register Wholesale Buyer
          </h1>
          <p className="mt-1.5 text-[14px] text-slate-600">
            Create a buyer account to manage cart, bulk pricing, and B2B orders.
          </p>
        </div>

        {formError ? (
          <div
            role="alert"
            className="mt-5 rounded-[8px] border border-brick-600 bg-porcelain-100 p-3 text-[13px] font-semibold text-brick-600"
          >
            {formError}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} noValidate className="mt-6 flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              id="signup-fullname"
              label="Full name"
              required
              autoComplete="name"
              placeholder="Full name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              error={errors.fullName}
            />
            <Input
              id="signup-company"
              label="Company / Shop name"
              required
              placeholder="e.g., Dhaka Kitchen Mart"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              error={errors.companyName}
            />
          </div>

          <Input
            id="signup-email"
            label="Business email"
            type="email"
            required
            autoComplete="email"
            placeholder="buyer@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={errors.email}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              id="signup-phone"
              label="Mobile / Phone (optional)"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="017XXXXXXXX"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              error={errors.phone}
            />
            <Input
              id="signup-taxid"
              label="BIN / Tax ID (optional)"
              placeholder="e.g., 1234567890"
              value={taxId}
              onChange={(e) => setTaxId(e.target.value)}
              error={errors.taxId}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              id="signup-password"
              label="Password"
              type="password"
              required
              autoComplete="new-password"
              placeholder="Min 8 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={errors.password}
            />
            <Input
              id="signup-confirm-password"
              label="Confirm password"
              type="password"
              required
              autoComplete="new-password"
              placeholder="Re-enter password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              error={errors.confirmPassword}
            />
          </div>

          <div className="border-t border-line-300 pt-3">
            <p className="mb-3 text-[13px] font-semibold uppercase tracking-wide text-slate-600">
              Shipping address (optional)
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Input
                  id="signup-street"
                  label="Street address"
                  placeholder="House 14, Road 7, Dhanmondi"
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                />
              </div>
              <Input
                id="signup-city"
                label="City"
                placeholder="Dhaka"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
              <Input
                id="signup-state"
                label="State / Division (optional)"
                placeholder="Dhaka Division"
                value={state}
                onChange={(e) => setState(e.target.value)}
              />
              <Input
                id="signup-postal"
                label="Postal code"
                placeholder="1205"
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
              />
              <Input
                id="signup-country"
                label="Country"
                placeholder="Bangladesh"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
              />
            </div>
          </div>

          <Button
            type="submit"
            variant="primary"
            fullWidth
            isLoading={loading}
            className="mt-1"
          >
            Create Buyer Account
          </Button>
        </form>

        <p className="mt-5 text-center text-[14px] text-slate-600">
          Already have an account?{" "}
          <Link
            href="/account/login"
            className="font-semibold text-green-600 hover:underline"
          >
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
