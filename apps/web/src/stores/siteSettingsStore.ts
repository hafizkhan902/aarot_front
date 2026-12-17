"use client";

import { create } from "zustand";
import { siteSettingsApi } from "@/lib/api-client";
import type { SiteSettings } from "@/lib/api-types";

interface SiteSettingsState {
  settings: SiteSettings | null;
  loaded: boolean;
  loading: boolean;
  fetchSettings: (force?: boolean) => Promise<void>;
  setSettings: (settings: SiteSettings) => void;
}

export const useSiteSettingsStore = create<SiteSettingsState>((set, get) => ({
  settings: null,
  loaded: false,
  loading: false,

  fetchSettings: async (force = false) => {
    if (get().loading || (get().loaded && !force)) return;
    set({ loading: true });
    try {
      const settings = await siteSettingsApi.get();
      set({ settings, loaded: true, loading: false });
    } catch {
      set({ loaded: true, loading: false });
    }
  },

  setSettings: (settings) => set({ settings, loaded: true }),
}));
