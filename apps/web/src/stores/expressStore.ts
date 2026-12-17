"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { SellerLocation } from "@/lib/api-types";

export const EXPRESS_RADIUS_KM = 40;

interface ExpressState {
  expressEnabled: boolean;
  userLocation: SellerLocation | null;
  locating: boolean;
  locationError: string | null;
  locationModalOpen: boolean;
  toggleExpress: () => void;
  disableExpress: () => void;
  setUserLocation: (loc: SellerLocation) => void;
  detectLocation: () => void;
  openLocationModal: () => void;
  closeLocationModal: () => void;
}

export const useExpressStore = create<ExpressState>()(
  persist(
    (set, get) => ({
      expressEnabled: false,
      userLocation: null,
      locating: false,
      locationError: null,
      locationModalOpen: false,

      disableExpress: () =>
        set({ expressEnabled: false, locationError: null }),

      openLocationModal: () => set({ locationModalOpen: true }),
      closeLocationModal: () => set({ locationModalOpen: false }),

      setUserLocation: (loc) =>
        set({
          userLocation: loc,
          expressEnabled: true,
          locationError: null,
          locationModalOpen: false,
        }),

      detectLocation: () => {
        if (typeof navigator === "undefined" || !navigator.geolocation) {
          set({
            locating: false,
            locationError: "Browser geolocation unavailable. Pick your area on the map.",
            locationModalOpen: true,
          });
          return;
        }
        set({ locating: true, locationError: null });
        navigator.geolocation.getCurrentPosition(
          async (pos) => {
            const latitude = Number(pos.coords.latitude.toFixed(6));
            const longitude = Number(pos.coords.longitude.toFixed(6));
            let resolved: SellerLocation = {
              latitude,
              longitude,
              formattedAddress: `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`,
            };
            try {
              const res = await fetch(
                `/api/geocode?lat=${encodeURIComponent(String(latitude))}&lon=${encodeURIComponent(String(longitude))}`
              );
              const data = (await res.json()) as {
                result?: SellerLocation | null;
              };
              if (data?.result) {
                resolved = { ...data.result, latitude, longitude };
              }
            } catch {
              // keep raw coordinates label
            }
            set({
              userLocation: resolved,
              expressEnabled: true,
              locating: false,
              locationError: null,
              locationModalOpen: false,
            });
          },
          () => {
            set({
              locating: false,
              locationError:
                "Location permission denied. Search or pick your location to use Express.",
              locationModalOpen: true,
            });
          },
          { enableHighAccuracy: true, timeout: 10000 }
        );
      },

      toggleExpress: () => {
        const { expressEnabled, userLocation, detectLocation } = get();
        if (expressEnabled) {
          set({ expressEnabled: false, locationError: null });
          return;
        }
        if (userLocation) {
          set({ expressEnabled: true, locationError: null });
          return;
        }
        detectLocation();
      },
    }),
    {
      name: "aarot_express_v1",
      partialize: (state) => ({
        expressEnabled: state.expressEnabled,
        userLocation: state.userLocation,
      }),
    }
  )
);
