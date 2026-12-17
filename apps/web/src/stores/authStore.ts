"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { ApiError, authApi, sellerPortalApi, usersApi } from "@/lib/api-client";
import type {
  ApiUser,
  RegisterDto,
  UpdateProfileDto,
} from "@/lib/api-types";

interface AuthState {
  accessToken: string | null;
  user: ApiUser | null;
  loading: boolean;
  login: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; user?: ApiUser; error?: string }>;
  register: (
    dto: RegisterDto
  ) => Promise<{ ok: boolean; user?: ApiUser; error?: string }>;
  refreshMe: () => Promise<ApiUser | null>;
  updateProfile: (
    dto: UpdateProfileDto
  ) => Promise<{ ok: boolean; user?: ApiUser; error?: string }>;
  changePassword: (
    newPassword: string,
    confirmPassword: string
  ) => Promise<{ ok: boolean; user?: ApiUser; error?: string }>;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      accessToken: null,
      user: null,
      loading: false,

      login: async (email, password) => {
        set({ loading: true });
        try {
          const res = await authApi.login({
            email: email.trim(),
            password,
          });
          set({
            accessToken: res.accessToken,
            user: res.user,
            loading: false,
          });
          return { ok: true, user: res.user };
        } catch (err) {
          set({ loading: false });
          const error =
            err instanceof ApiError
              ? err.message
              : "Could not sign in. Please check your credentials.";
          return { ok: false, error };
        }
      },

      register: async (dto) => {
        set({ loading: true });
        try {
          const res = await authApi.register(dto);
          set({
            accessToken: res.accessToken,
            user: res.user,
            loading: false,
          });
          return { ok: true, user: res.user };
        } catch (err) {
          set({ loading: false });
          const error =
            err instanceof ApiError
              ? err.message
              : "Could not create account. Please try again.";
          return { ok: false, error };
        }
      },

      refreshMe: async () => {
        const token = get().accessToken;
        const currentUser = get().user;
        if (!token) return null;
        if (currentUser?.role === "seller" && !currentUser.mustChangePassword) {
          try {
            const insights = await sellerPortalApi.getInsights(token);
            const accountObj =
              insights.account && typeof insights.account === "object"
                ? insights.account
                : insights.seller?.account &&
                    typeof insights.seller.account === "object"
                  ? insights.seller.account
                  : null;
            const updated: ApiUser = {
              ...currentUser,
              fullName: accountObj?.fullName ?? currentUser.fullName,
              email: accountObj?.email ?? currentUser.email,
              companyName: insights.seller.companyName || currentUser.companyName,
              sellerId: insights.seller._id,
              canEditProducts: Boolean(
                insights.canEditProducts ??
                  accountObj?.canEditProducts ??
                  insights.seller.canEditProducts
              ),
              mustChangePassword: Boolean(
                accountObj?.mustChangePassword ?? currentUser.mustChangePassword
              ),
            };
            set({ user: updated });
            return updated;
          } catch (err) {
            if (err instanceof ApiError && err.status === 401) {
              set({ accessToken: null, user: null });
              return null;
            }
            if (!(err instanceof ApiError && err.status === 403)) {
              return null;
            }
          }
        }
        try {
          const me = await usersApi.getMe(token);
          set({ user: me });
          return me;
        } catch (err) {
          if (err instanceof ApiError && err.status === 401) {
            set({ accessToken: null, user: null });
          }
          return null;
        }
      },

      updateProfile: async (dto) => {
        const token = get().accessToken;
        if (!token) {
          return { ok: false, error: "Please sign in first." };
        }
        try {
          const updated = await usersApi.updateMe(token, dto);
          set({ user: updated });
          return { ok: true, user: updated };
        } catch (err) {
          const error =
            err instanceof ApiError
              ? err.message
              : "Could not update profile.";
          return { ok: false, error };
        }
      },

      changePassword: async (newPassword, confirmPassword) => {
        const token = get().accessToken;
        if (!token) {
          return { ok: false, error: "Please sign in first." };
        }
        set({ loading: true });
        try {
          const res = await authApi.changePassword(token, {
            newPassword,
            confirmPassword,
          });
          set({
            accessToken: res.accessToken,
            user: res.user,
            loading: false,
          });
          return { ok: true, user: res.user };
        } catch (err) {
          set({ loading: false });
          const error =
            err instanceof ApiError
              ? err.message
              : "Could not update password. Please try again.";
          return { ok: false, error };
        }
      },

      logout: () => set({ accessToken: null, user: null }),
    }),
    {
      name: "aarot_auth_v2",
      partialize: (state) => ({
        accessToken: state.accessToken,
        user: state.user,
      }),
    }
  )
);

export function useCurrentUser(): ApiUser | null {
  return useAuthStore((s) => s.user);
}

export function useAccessToken(): string | null {
  return useAuthStore((s) => s.accessToken);
}

export function useIsAdmin(): boolean {
  return useAuthStore((s) => s.user?.role === "admin");
}

export function useIsSeller(): boolean {
  return useAuthStore((s) => s.user?.role === "seller");
}
