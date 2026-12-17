"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ExternalLink,
  MapPin,
  Pencil,
  ShieldCheck,
  Trash2,
  UserCheck,
} from "lucide-react";
import { useAccessToken, useIsAdmin } from "@/stores/authStore";
import { useToastStore } from "@/stores/toastStore";
import { ApiError, adminSellersApi } from "@/lib/api-client";
import type { ApiSeller, CreateSellerDto, SellerLocation } from "@/lib/api-types";
import { useMounted } from "@/lib/useMounted";
import { Button } from "@/components/ui/Button";
import { Input, Textarea } from "@/components/ui/Input";
import {
  OsmLocationPicker,
  buildGoogleMapsUrl,
  formatSellerLocationText,
} from "@/components/ui/OsmLocationPicker";

export default function AdminSellersPage() {
  const router = useRouter();
  const hydrated = useMounted();
  const accessToken = useAccessToken();
  const isAdmin = useIsAdmin();
  const showToast = useToastStore((s) => s.showToast);

  const [sellers, setSellers] = useState<ApiSeller[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [companyName, setCompanyName] = useState("");
  const [contactName, setContactName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [taxId, setTaxId] = useState("");
  const [notes, setNotes] = useState("");
  const [location, setLocation] = useState<SellerLocation | null>(null);
  const [isActive, setIsActive] = useState(true);

  const loadSellers = useCallback(async () => {
    if (!accessToken || !isAdmin) return;
    setLoading(true);
    try {
      const res = await adminSellersApi.list(accessToken, {
        page: 1,
        limit: 100,
      });
      setSellers(res.items);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Failed to load sellers",
        "error"
      );
    } finally {
      setLoading(false);
    }
  }, [accessToken, isAdmin, showToast]);

  useEffect(() => {
    if (!hydrated) return;
    if (!accessToken || !isAdmin) {
      router.replace("/admin/login");
      return;
    }
    loadSellers();
  }, [hydrated, accessToken, isAdmin, router, loadSellers]);

  if (!hydrated || !accessToken || !isAdmin) return null;

  const resetForm = () => {
    setEditingId(null);
    setCompanyName("");
    setContactName("");
    setPhone("");
    setEmail("");
    setTaxId("");
    setNotes("");
    setLocation(null);
    setIsActive(true);
  };

  const handleEdit = (s: ApiSeller) => {
    setEditingId(s._id);
    setCompanyName(s.companyName);
    setContactName(s.contactName);
    setPhone(s.phone);
    setEmail(s.email ?? "");
    setTaxId(s.taxId ?? "");
    setNotes(s.notes ?? "");
    setLocation(s.location ?? null);
    setIsActive(s.isActive);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim() || !contactName.trim() || !phone.trim()) return;
    setSaving(true);
    try {
      const dto: CreateSellerDto = {
        companyName: companyName.trim(),
        contactName: contactName.trim(),
        phone: phone.trim(),
        ...(email.trim() ? { email: email.trim() } : {}),
        ...(taxId.trim() ? { taxId: taxId.trim() } : {}),
        ...(location
          ? {
              location,
              ...(location.city && location.country
                ? {
                    address: {
                      street:
                        location.area ||
                        location.formattedAddress ||
                        location.city,
                      city: location.city,
                      ...(location.state ? { state: location.state } : {}),
                      postalCode: "0000",
                      country: location.country,
                    },
                  }
                : {}),
            }
          : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
        isActive,
      };
      if (editingId) {
        const updated = await adminSellersApi.update(accessToken, editingId, dto);
        setSellers((prev) =>
          prev.map((s) => (s._id === updated._id ? updated : s))
        );
        showToast(`Updated seller "${updated.companyName}"`);
      } else {
        const created = await adminSellersApi.create(accessToken, dto);
        setSellers((prev) => [created, ...prev]);
        showToast(`Created seller "${created.companyName}"`);
      }
      resetForm();
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Failed to save seller",
        "error"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (s: ApiSeller) => {
    if (!window.confirm(`Delete seller "${s.companyName}"?`)) return;
    try {
      await adminSellersApi.remove(accessToken, s._id);
      setSellers((prev) => prev.filter((item) => item._id !== s._id));
      showToast(`Deleted "${s.companyName}"`);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Failed to delete seller",
        "error"
      );
    }
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-5 lg:px-6">
      <h1 className="text-[26px] text-ink-900 sm:text-[32px]">
        Sellers &amp; Supplier Accounts
      </h1>
      <p className="text-[14px] text-slate-600">
        Click any seller profile to view insights (products, total orders),
        create dedicated seller login credentials, and grant product editing
        permissions.
      </p>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="h-fit rounded-[12px] border border-line-300 bg-surface p-5 lg:col-span-4">
          <h2 className="text-[18px] text-ink-900">
            {editingId ? "Edit seller" : "Add seller"}
          </h2>
          <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3.5">
            <Input
              id="seller-company"
              label="Company name"
              required
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
            />
            <Input
              id="seller-contact"
              label="Contact person"
              required
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
            />
            <Input
              id="seller-phone"
              label="Phone"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
            <Input
              id="seller-email"
              label="Email (optional)"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Input
              id="seller-tax"
              label="Tax ID (optional)"
              value={taxId}
              onChange={(e) => setTaxId(e.target.value)}
            />
            <OsmLocationPicker
              value={location}
              onChange={setLocation}
              compact
            />
            <Textarea
              id="seller-notes"
              label="Internal notes (optional)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
            <label className="flex min-h-[40px] cursor-pointer items-center gap-2 text-[14px] font-semibold text-ink-900">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 accent-green-600"
              />
              Active supplier
            </label>
            <div className="flex gap-2">
              <Button type="submit" variant="primary" fullWidth isLoading={saving}>
                {editingId ? "Update" : "Create"}
              </Button>
              {editingId ? (
                <Button type="button" variant="secondary" onClick={resetForm}>
                  Cancel
                </Button>
              ) : null}
            </div>
          </form>
        </section>

        <section className="rounded-[12px] border border-line-300 bg-surface lg:col-span-8">
          {loading ? (
            <div className="h-48 animate-skeleton bg-surface" />
          ) : sellers.length === 0 ? (
            <div className="p-8 text-center text-[15px] text-slate-600">
              No sellers added yet.
            </div>
          ) : (
            <ul className="divide-y divide-line-300">
              {sellers.map((s) => {
                const rawAccount = s.account ?? s.user ?? null;
                const accountObj =
                  rawAccount && typeof rawAccount === "object"
                    ? rawAccount
                    : null;
                const hasAccount = Boolean(rawAccount);
                const canEdit =
                  accountObj?.canEditProducts ?? s.canEditProducts ?? false;

                return (
                  <li
                    key={s._id}
                    className="flex flex-wrap items-center justify-between gap-3 p-4 hover:bg-porcelain-100/50"
                  >
                    <Link
                      href={`/admin/sellers/${s._id}`}
                      className="min-w-0 flex-1 group"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[16px] font-semibold text-ink-900 group-hover:text-green-600 group-hover:underline">
                          {s.companyName}
                        </p>
                        {!s.isActive ? (
                          <span className="rounded-[6px] border border-line-300 bg-porcelain-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                            Inactive
                          </span>
                        ) : null}
                        {hasAccount ? (
                          <span className="inline-flex items-center gap-1 rounded-[6px] border border-green-600 bg-surface px-2 py-0.5 text-[11px] font-semibold text-green-600">
                            <UserCheck className="h-3 w-3" aria-hidden="true" />
                            Account Active
                          </span>
                        ) : null}
                        {canEdit ? (
                          <span className="inline-flex items-center gap-1 rounded-[6px] border border-ink-900 bg-porcelain-100 px-2 py-0.5 text-[11px] font-semibold text-ink-900">
                            <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                            Can Edit Products
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-0.5 text-[13px] text-slate-600">
                        {s.contactName} · {s.phone}
                        {s.email ? ` · ${s.email}` : ""}
                      </p>
                      {s.location ? (
                        <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[12px] text-green-600">
                          <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{formatSellerLocationText(s.location)}</span>
                        </p>
                      ) : null}
                      {s.notes ? (
                        <p className="mt-0.5 text-[12px] text-slate-600">
                          {s.notes}
                        </p>
                      ) : null}
                    </Link>

                    <div className="flex items-center gap-2">
                      <Link
                        href={`/admin/sellers/${s._id}`}
                        className="inline-flex min-h-[40px] items-center gap-1 rounded-[8px] border border-green-600 bg-surface px-3 text-[13px] font-semibold text-green-600 hover:bg-porcelain-100"
                      >
                        <span>Profile &amp; Insights</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                      {s.location ? (
                        <a
                          href={buildGoogleMapsUrl(
                            s.location.latitude,
                            s.location.longitude
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`View ${s.companyName} on Google Maps`}
                          title="View on Google Maps"
                          className="flex h-[40px] w-[40px] items-center justify-center rounded-[8px] border border-line-300 text-green-600 hover:border-green-600"
                        >
                          <ExternalLink className="h-4 w-4" aria-hidden="true" />
                        </a>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => handleEdit(s)}
                        aria-label={`Quick edit ${s.companyName}`}
                        className="flex h-[40px] w-[40px] items-center justify-center rounded-[8px] border border-line-300 text-ink-900 hover:border-green-600 cursor-pointer"
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(s)}
                        aria-label={`Delete ${s.companyName}`}
                        className="flex h-[40px] w-[40px] items-center justify-center rounded-[8px] border border-line-300 text-slate-600 hover:border-brick-600 hover:text-brick-600 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
