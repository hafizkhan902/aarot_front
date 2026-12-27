"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { useAccessToken, useCurrentUser, useIsAdmin } from "@/stores/authStore";
import { useToastStore } from "@/stores/toastStore";
import { ApiError, adminUsersApi } from "@/lib/api-client";
import type { ApiUser, BuyerStatus, Role } from "@/lib/api-types";
import { useMounted } from "@/lib/useMounted";
import { formatShortDate } from "@/lib/format";
import { BuyerStatusBadge } from "@/components/ui/Badge";

export default function AdminUsersPage() {
  const router = useRouter();
  const hydrated = useMounted();
  const accessToken = useAccessToken();
  const currentUser = useCurrentUser();
  const isAdmin = useIsAdmin();
  const showToast = useToastStore((s) => s.showToast);

  const [users, setUsers] = useState<ApiUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"" | Role>("");
  const [statusFilter, setStatusFilter] = useState<"" | BuyerStatus>("");

  const loadUsers = useCallback(async () => {
    if (!accessToken || !isAdmin) return;
    setLoading(true);
    try {
      const res = await adminUsersApi.list(accessToken, {
        page: 1,
        limit: 50,
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(roleFilter ? { role: roleFilter } : {}),
        ...(statusFilter ? { buyerStatus: statusFilter } : {}),
      });
      setUsers(res.items);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Failed to load users",
        "error"
      );
    } finally {
      setLoading(false);
    }
  }, [accessToken, isAdmin, search, roleFilter, statusFilter, showToast]);

  useEffect(() => {
    if (!hydrated) return;
    if (!accessToken || !isAdmin) {
      router.replace("/account/login");
      return;
    }
    loadUsers();
  }, [hydrated, accessToken, isAdmin, router, loadUsers]);

  if (!hydrated || !accessToken || !isAdmin) return null;

  const handleStatusChange = async (userId: string, buyerStatus: BuyerStatus) => {
    try {
      const updated = await adminUsersApi.updateStatus(accessToken, userId, {
        buyerStatus,
      });
      setUsers((prev) => prev.map((u) => (u._id === updated._id ? updated : u)));
      showToast(`Updated ${updated.fullName} to ${buyerStatus}`);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Status update failed",
        "error"
      );
    }
  };

  const handleRoleChange = async (userId: string, role: Role) => {
    try {
      const updated = await adminUsersApi.patch(accessToken, userId, { role });
      setUsers((prev) => prev.map((u) => (u._id === updated._id ? updated : u)));
      showToast(`Updated ${updated.fullName} role to ${role}`);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Role update failed",
        "error"
      );
    }
  };

  const handleDelete = async (user: ApiUser) => {
    if (user._id === currentUser?._id) {
      showToast("You cannot delete your own active admin account", "error");
      return;
    }
    if (!window.confirm(`Delete user "${user.fullName}" (${user.email})?`)) {
      return;
    }
    try {
      await adminUsersApi.remove(accessToken, user._id);
      setUsers((prev) => prev.filter((u) => u._id !== user._id));
      showToast(`Deleted user ${user.email}`);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Delete failed",
        "error"
      );
    }
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-5 lg:px-6">
      <h1 className="text-[26px] text-ink-900 sm:text-[32px]">
        Users &amp; Buyer Approvals
      </h1>
      <p className="text-[14px] text-slate-600">
        Approve wholesale buyers, change roles, or suspend accounts via `/api/v1/admin/users`.
      </p>

      <div className="mt-5 flex flex-wrap gap-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, email, or company..."
          className="min-h-[44px] w-full max-w-[320px] rounded-[8px] border border-line-300 bg-surface px-3.5 text-[14px] text-ink-900"
        />
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as "" | Role)}
          className="min-h-[44px] rounded-[8px] border border-line-300 bg-surface px-3 text-[14px] font-semibold text-ink-900"
        >
          <option value="">All roles</option>
          <option value="buyer">Buyers</option>
          <option value="admin">Admins</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as "" | BuyerStatus)}
          className="min-h-[44px] rounded-[8px] border border-line-300 bg-surface px-3 text-[14px] font-semibold text-ink-900"
        >
          <option value="">All statuses</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="suspended">Suspended</option>
        </select>
      </div>

      <div className="mt-5 overflow-hidden rounded-[12px] border border-line-300 bg-surface">
        {loading ? (
          <div className="h-48 animate-skeleton bg-surface" />
        ) : users.length === 0 ? (
          <div className="p-8 text-center text-[15px] text-slate-600">
            No users found.
          </div>
        ) : (
          <ul className="divide-y divide-line-300">
            {users.map((user) => (
              <li
                key={user._id}
                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[15px] font-semibold text-ink-900">
                      {user.fullName}
                    </p>
                    <span className="rounded-[6px] border border-line-300 bg-porcelain-100 px-2 py-0.5 text-[11px] font-semibold uppercase text-ink-900">
                      {user.role}
                    </span>
                    <BuyerStatusBadge status={user.buyerStatus} />
                  </div>
                  <p className="mt-0.5 text-[13px] text-slate-600">
                    {user.companyName} · {user.email}
                    {user.phone ? ` · ${user.phone}` : ""} · Joined{" "}
                    {formatShortDate(user.createdAt)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label={`Buyer status for ${user.fullName}`}
                    value={user.buyerStatus}
                    onChange={(e) =>
                      handleStatusChange(user._id, e.target.value as BuyerStatus)
                    }
                    className="min-h-[42px] rounded-[8px] border border-green-600 bg-surface px-3 text-[13px] font-semibold text-green-600"
                  >
                    <option value="pending">Pending</option>
                    <option value="approved">Approved</option>
                    <option value="rejected">Rejected</option>
                    <option value="suspended">Suspended</option>
                  </select>

                  <select
                    aria-label={`Role for ${user.fullName}`}
                    value={user.role}
                    onChange={(e) =>
                      handleRoleChange(user._id, e.target.value as Role)
                    }
                    className="min-h-[42px] rounded-[8px] border border-line-300 bg-surface px-3 text-[13px] font-semibold text-ink-900"
                  >
                    <option value="buyer">Buyer</option>
                    <option value="admin">Admin</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => handleDelete(user)}
                    aria-label={`Delete ${user.fullName}`}
                    className="flex h-[42px] w-[42px] items-center justify-center rounded-[8px] border border-line-300 text-slate-600 hover:border-brick-600 hover:text-brick-600 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
