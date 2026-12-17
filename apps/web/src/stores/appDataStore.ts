"use client";

import { create } from "zustand";
import { categoriesApi, productsApi } from "@/lib/api-client";
import { mapApiCategory, mapApiProduct } from "@/lib/mappers";
import type { Category, Product } from "@/lib/types";

interface AppDataState {
  categories: Category[];
  products: Product[];
  catalogLoaded: boolean;
  catalogLoading: boolean;
  catalogError: string | null;
  fetchCatalog: (force?: boolean) => Promise<void>;
}

export const useAppDataStore = create<AppDataState>((set, get) => ({
  categories: [],
  products: [],
  catalogLoaded: false,
  catalogLoading: false,
  catalogError: null,

  fetchCatalog: async (force = false) => {
    if (get().catalogLoading || (get().catalogLoaded && !force)) return;
    set({ catalogLoading: true, catalogError: null });
    try {
      const [rawCategories, rawProductsRes] = await Promise.all([
        categoriesApi.list(),
        productsApi.list({ page: 1, limit: 100 }),
      ]);
      const mappedCategories = rawCategories.map((c, idx) =>
        mapApiCategory(c, idx)
      );
      const mappedProducts = rawProductsRes.items.map((p) =>
        mapApiProduct(p, mappedCategories)
      );
      set({
        categories: mappedCategories,
        products: mappedProducts,
        catalogLoaded: true,
        catalogLoading: false,
        catalogError: null,
      });
    } catch (err) {
      set({
        categories: [],
        products: [],
        catalogLoaded: true,
        catalogLoading: false,
        catalogError:
          err instanceof Error ? err.message : "Failed to load catalog from backend",
      });
    }
  },
}));
