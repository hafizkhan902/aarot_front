"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { cartApi } from "@/lib/api-client";
import type { CartResponse } from "@/lib/api-types";
import type { CartItem } from "@/lib/types";
import { useAuthStore } from "./authStore";
import { useExpressStore } from "./expressStore";

interface CartSummary {
  itemCount: number;
  totalQuantity: number;
  subtotal: number;
  totalSavings: number;
  codAdvanceTotal?: number;
  hasExpressItems?: boolean;
  canCheckout: boolean;
}

interface CartState {
  items: CartItem[];
  serverSummary: CartSummary | null;
  drawerOpen: boolean;
  syncing: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  syncWithBackend: () => Promise<void>;
  addItem: (item: CartItem) => Promise<void>;
  updateQuantity: (
    productId: string,
    variantId: string | undefined,
    qty: number
  ) => Promise<void>;
  removeItem: (productId: string, variantId?: string) => Promise<void>;
  clearCart: (syncBackend?: boolean) => Promise<void>;
}

const sameKey = (
  a: { productId: string; variantId?: string },
  b: { productId: string; variantId?: string }
) => a.productId === b.productId && (a.variantId ?? "") === (b.variantId ?? "");

function mapServerCart(res: CartResponse): {
  items: CartItem[];
  summary: CartSummary;
} {
  const items: CartItem[] = res.items.map((line) => ({
    productId: line.product._id,
    slug: line.product.slug,
    name: line.product.name,
    image: line.product.images[0] || "",
    unit: line.product.unit,
    packSize: line.product.packSize,
    orderIncrement: line.product.orderIncrement,
    stockQuantity: line.product.stockQuantity,
    unitPriceTk: line.unitPrice,
    baseUnitPriceTk: line.baseUnitPrice,
    savingsPerUnitTk: line.savingsPerUnit,
    codAdvancePercent: line.codAdvancePercent ?? line.product.codAdvancePercent ?? 0,
    quantity: line.quantity,
    isExpress: Boolean(line.isExpress),
    minOrderQty: line.product.moq,
    moqValid: line.moqValid,
    stockSufficient: line.stockSufficient,
  }));
  return { items, summary: res.summary };
}

function isObjectId(value: string): boolean {
  return /^[0-9a-fA-F]{24}$/.test(value);
}

let cartSyncQueue: Promise<unknown> = Promise.resolve();
let inFlightSync: Promise<void> | null = null;

function enqueueCartOp<T>(task: () => Promise<T>): Promise<T> {
  const next = cartSyncQueue.then(task, task);
  cartSyncQueue = next.catch(() => undefined);
  return next;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      serverSummary: null,
      drawerOpen: false,
      syncing: false,
      openDrawer: () => set({ drawerOpen: true }),
      closeDrawer: () => set({ drawerOpen: false }),

      syncWithBackend: async () => {
        const token = useAuthStore.getState().accessToken;
        if (!token) {
          set({ serverSummary: null });
          return;
        }
        if (inFlightSync) {
          return inFlightSync;
        }
        inFlightSync = enqueueCartOp(async () => {
          set({ syncing: true });
          try {
            const localItems = get().items.filter((i) => isObjectId(i.productId));
            let res = await cartApi.get(token);
            if (localItems.length > 0 && res.items.length === 0) {
              for (const item of localItems) {
                try {
                  res = await cartApi.addItem(token, {
                    productId: item.productId,
                    quantity: Math.max(item.minOrderQty, item.quantity),
                    isExpress: Boolean(item.isExpress),
                  });
                } catch {
                  // skip unavailable item
                }
              }
            }
            const mapped = mapServerCart(res);
            set({
              items: mapped.items,
              serverSummary: mapped.summary,
              syncing: false,
            });
          } catch {
            set({ syncing: false });
          } finally {
            inFlightSync = null;
          }
        });
        return inFlightSync;
      },

      addItem: async (incoming) => {
        const token = useAuthStore.getState().accessToken;
        const expressEnabled = useExpressStore.getState().expressEnabled;
        const itemIsExpress = Boolean(incoming.isExpress ?? expressEnabled);

        set((state) => {
          const existingIdx = state.items.findIndex((i) =>
            sameKey(i, incoming)
          );
          if (existingIdx >= 0) {
            const updated = [...state.items];
            updated[existingIdx] = {
              ...updated[existingIdx],
              quantity: Math.min(
                9999,
                updated[existingIdx].quantity + incoming.quantity
              ),
              unitPriceTk: incoming.unitPriceTk,
              isExpress: Boolean(updated[existingIdx].isExpress || itemIsExpress),
            };
            return { items: updated };
          }
          return {
            items: [
              ...state.items,
              {
                ...incoming,
                isExpress: itemIsExpress,
                quantity: Math.max(incoming.minOrderQty, incoming.quantity),
              },
            ],
          };
        });

        if (token && isObjectId(incoming.productId)) {
          await enqueueCartOp(async () => {
            try {
              const res = await cartApi.addItem(token, {
                productId: incoming.productId,
                quantity: Math.max(incoming.minOrderQty, incoming.quantity),
                isExpress: itemIsExpress,
              });
              const mapped = mapServerCart(res);
              set({ items: mapped.items, serverSummary: mapped.summary });
            } catch {
              // keep local state if backend rejects
            }
          });
        }
      },

      updateQuantity: async (productId, variantId, qty) => {
        const token = useAuthStore.getState().accessToken;
        set((state) => ({
          items: state.items
            .map((item) => {
              if (!sameKey(item, { productId, variantId })) return item;
              return {
                ...item,
                quantity: Math.max(item.minOrderQty, Math.min(9999, qty)),
              };
            })
            .filter((item) => item.quantity > 0),
        }));

        if (token && isObjectId(productId)) {
          await enqueueCartOp(async () => {
            try {
              const res = await cartApi.updateItem(token, productId, {
                quantity: Math.max(1, qty),
              });
              const mapped = mapServerCart(res);
              set({ items: mapped.items, serverSummary: mapped.summary });
            } catch {
              // ignore
            }
          });
        }
      },

      removeItem: async (productId, variantId) => {
        const token = useAuthStore.getState().accessToken;
        set((state) => ({
          items: state.items.filter(
            (i) => !sameKey(i, { productId, variantId })
          ),
        }));

        if (token && isObjectId(productId)) {
          await enqueueCartOp(async () => {
            try {
              const res = await cartApi.removeItem(token, productId);
              const mapped = mapServerCart(res);
              set({ items: mapped.items, serverSummary: mapped.summary });
            } catch {
              // ignore
            }
          });
        }
      },

      clearCart: async (syncBackend = false) => {
        const token = useAuthStore.getState().accessToken;
        set({ items: [], serverSummary: null });
        if (syncBackend && token) {
          await enqueueCartOp(async () => {
            try {
              await cartApi.clear(token);
            } catch {
              // ignore
            }
          });
        }
      },
    }),
    {
      name: "aarot_cart_v1",
      partialize: (state) => ({ items: state.items }),
    }
  )
);

export function getCartSubtotal(items: CartItem[]): number {
  return items.reduce((sum, item) => sum + item.unitPriceTk * item.quantity, 0);
}

export function getCartCount(items: CartItem[]): number {
  return items.reduce((sum, item) => sum + item.quantity, 0);
}
