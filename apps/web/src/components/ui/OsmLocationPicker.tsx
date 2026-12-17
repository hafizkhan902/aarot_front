"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Crosshair,
  ExternalLink,
  MapPin,
  Minus,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import type { SellerLocation } from "@/lib/api-types";
import { Input } from "./Input";
import { Button } from "./Button";

const DEFAULT_CENTER = { lat: 23.8103, lng: 90.4125 }; // Dhaka, Bangladesh

function lonToWorldX(lng: number, zoom: number): number {
  return ((lng + 180) / 360) * 256 * Math.pow(2, zoom);
}

function latToWorldY(lat: number, zoom: number): number {
  const clamped = Math.max(-85, Math.min(85, lat));
  const rad = (clamped * Math.PI) / 180;
  return (
    ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) *
    256 *
    Math.pow(2, zoom)
  );
}

function worldXToLon(x: number, zoom: number): number {
  return (x / (256 * Math.pow(2, zoom))) * 360 - 180;
}

function worldYToLat(y: number, zoom: number): number {
  const n = Math.PI - (2 * Math.PI * y) / (256 * Math.pow(2, zoom));
  return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
}

export function buildGoogleMapsUrl(
  latitude: number,
  longitude: number
): string {
  return `https://www.google.com/maps?q=${latitude},${longitude}`;
}

export function formatSellerLocationText(loc?: SellerLocation | null): string {
  if (!loc) return "";
  if (loc.formattedAddress) return loc.formattedAddress;
  return [loc.area, loc.city, loc.state, loc.country]
    .filter(Boolean)
    .join(", ");
}

interface GeocodeSuggestion extends SellerLocation {
  formattedAddress: string;
}

interface OsmLocationPickerProps {
  value: SellerLocation | null;
  onChange: (next: SellerLocation | null) => void;
  compact?: boolean;
}

export function OsmLocationPicker({
  value,
  onChange,
  compact = false,
}: OsmLocationPickerProps) {
  const [searchText, setSearchText] = useState("");
  const [suggestions, setSuggestions] = useState<GeocodeSuggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [reversing, setReversing] = useState(false);
  const [geoError, setGeoError] = useState("");
  const [zoom, setZoom] = useState(value ? 14 : 11);
  const [center, setCenter] = useState<{ lat: number; lng: number }>(() =>
    value
      ? { lat: value.latitude, lng: value.longitude }
      : DEFAULT_CENTER
  );

  const mapBoxRef = useRef<HTMLDivElement>(null);
  const dragStateRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    startCenterX: number;
    startCenterY: number;
  } | null>(null);

  const valueLat = value?.latitude;
  const valueLng = value?.longitude;

  useEffect(() => {
    if (typeof valueLat === "number" && typeof valueLng === "number") {
      setCenter({ lat: valueLat, lng: valueLng });
    }
  }, [valueLat, valueLng]);

  const reverseLookup = useCallback(
    async (lat: number, lng: number) => {
      setReversing(true);
      setGeoError("");
      try {
        const res = await fetch(
          `/api/geocode?lat=${encodeURIComponent(String(lat))}&lon=${encodeURIComponent(String(lng))}`
        );
        const data = (await res.json()) as {
          result?: GeocodeSuggestion | null;
        };
        if (data?.result) {
          onChange({
            ...data.result,
            latitude: Number(lat.toFixed(6)),
            longitude: Number(lng.toFixed(6)),
          });
        } else {
          onChange({
            latitude: Number(lat.toFixed(6)),
            longitude: Number(lng.toFixed(6)),
            formattedAddress:
              value?.formattedAddress ||
              `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
            area: value?.area,
            city: value?.city,
            state: value?.state,
            country: value?.country || "Bangladesh",
          });
        }
      } catch {
        onChange({
          latitude: Number(lat.toFixed(6)),
          longitude: Number(lng.toFixed(6)),
          formattedAddress:
            value?.formattedAddress || `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
          area: value?.area,
          city: value?.city,
          state: value?.state,
          country: value?.country || "Bangladesh",
        });
      } finally {
        setReversing(false);
      }
    },
    [onChange, value?.area, value?.city, value?.country, value?.formattedAddress, value?.state]
  );

  const handleSearch = async () => {
    const q = searchText.trim();
    if (!q) return;
    setSearching(true);
    setGeoError("");
    try {
      const res = await fetch(`/api/geocode?q=${encodeURIComponent(q)}`);
      const data = (await res.json()) as {
        results?: GeocodeSuggestion[];
        message?: string;
      };
      if (!res.ok) {
        setGeoError(data.message || "Search failed.");
        setSuggestions([]);
        return;
      }
      const list = data.results ?? [];
      setSuggestions(list);
      if (list.length === 0) {
        setGeoError("No matching location found on OpenStreetMap.");
      }
    } catch {
      setGeoError("Could not search OpenStreetMap right now.");
    } finally {
      setSearching(false);
    }
  };

  const handleSelectSuggestion = (item: GeocodeSuggestion) => {
    setSuggestions([]);
    setSearchText(item.formattedAddress);
    setCenter({ lat: item.latitude, lng: item.longitude });
    setZoom(15);
    onChange({
      latitude: Number(item.latitude.toFixed(6)),
      longitude: Number(item.longitude.toFixed(6)),
      formattedAddress: item.formattedAddress,
      area: item.area,
      city: item.city,
      state: item.state,
      country: item.country,
      placeId: item.placeId,
    });
  };

  const handleUseMyGps = () => {
    setGeoError("");
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoError("Browser geolocation is unavailable.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setCenter({ lat, lng });
        setZoom(15);
        reverseLookup(lat, lng);
      },
      () => {
        setGeoError("Location permission denied. Search or click the map.");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  // Slippy map tile grid math
  const mapWidth = 560;
  const mapHeight = compact ? 210 : 250;
  const centerX = lonToWorldX(center.lng, zoom);
  const centerY = latToWorldY(center.lat, zoom);
  const topLeftX = centerX - mapWidth / 2;
  const topLeftY = centerY - mapHeight / 2;

  const minTileX = Math.floor(topLeftX / 256);
  const maxTileX = Math.floor((topLeftX + mapWidth) / 256);
  const minTileY = Math.floor(topLeftY / 256);
  const maxTileY = Math.floor((topLeftY + mapHeight) / 256);
  const maxTileIndex = Math.pow(2, zoom);

  const tiles: Array<{ key: string; url: string; left: number; top: number }> =
    [];
  for (let ty = minTileY; ty <= maxTileY; ty++) {
    if (ty < 0 || ty >= maxTileIndex) continue;
    for (let tx = minTileX; tx <= maxTileX; tx++) {
      const wrappedX = ((tx % maxTileIndex) + maxTileIndex) % maxTileIndex;
      tiles.push({
        key: `${zoom}-${tx}-${ty}`,
        url: `https://tile.openstreetmap.org/${zoom}/${wrappedX}/${ty}.png`,
        left: tx * 256 - topLeftX,
        top: ty * 256 - topLeftY,
      });
    }
  }

  const pinPos = value
    ? {
        x: lonToWorldX(value.longitude, zoom) - topLeftX,
        y: latToWorldY(value.latitude, zoom) - topLeftY,
      }
    : null;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragStateRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      startCenterX: centerX,
      startCenterY: centerY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragStateRef.current;
    if (!d || !d.active) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      d.moved = true;
      const nextLng = worldXToLon(d.startCenterX - dx, zoom);
      const nextLat = worldYToLat(d.startCenterY - dy, zoom);
      setCenter({
        lat: Math.max(-85, Math.min(85, nextLat)),
        lng: Math.max(-180, Math.min(180, nextLng)),
      });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragStateRef.current;
    dragStateRef.current = null;
    if (!d || d.moved || !mapBoxRef.current) return;

    const rect = mapBoxRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;
    // Adjust relative to rendered box width -> virtual world offset
    const offsetX = clickX - rect.width / 2;
    const offsetY = clickY - rect.height / 2;
    const clickedLat = Number(
      worldYToLat(centerY + offsetY, zoom).toFixed(6)
    );
    const clickedLng = Number(
      worldXToLon(centerX + offsetX, zoom).toFixed(6)
    );
    reverseLookup(clickedLat, clickedLng);
  };

  return (
    <div className="flex flex-col gap-3 rounded-[10px] border border-line-300 bg-porcelain-100 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-ink-900">
          <MapPin className="h-4 w-4 text-green-600" aria-hidden="true" />
          Seller Location (OpenStreetMap)
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleUseMyGps}
            className="inline-flex items-center gap-1 rounded-[6px] border border-line-300 bg-surface px-2.5 py-1 text-[12px] font-semibold text-ink-900 hover:border-green-600 cursor-pointer"
          >
            <Crosshair className="h-3.5 w-3.5 text-green-600" aria-hidden="true" />
            Use GPS
          </button>
          {value ? (
            <button
              type="button"
              onClick={() => {
                onChange(null);
                setSearchText("");
              }}
              className="inline-flex items-center gap-1 rounded-[6px] border border-line-300 bg-surface px-2 py-1 text-[12px] font-semibold text-brick-600 hover:border-brick-600 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear
            </button>
          ) : null}
        </div>
      </div>

      {/* Nominatim Search Bar */}
      <div className="relative">
        <div className="flex gap-2">
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleSearch();
              }
            }}
            placeholder="Search area, market, or city (e.g., Banani, Dhaka)..."
            aria-label="Search OpenStreetMap location"
            className="min-h-[40px] flex-1 rounded-[8px] border border-line-300 bg-surface px-3 text-[13px] text-ink-900 placeholder:text-slate-600 focus:border-green-600 focus:outline-none"
          />
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleSearch}
            isLoading={searching}
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            Find
          </Button>
        </div>

        {suggestions.length > 0 ? (
          <ul className="mt-1 max-h-48 overflow-y-auto rounded-[8px] border border-line-300 bg-surface divide-y divide-line-300">
            {suggestions.map((item) => (
              <li key={`${item.placeId}-${item.latitude}`}>
                <button
                  type="button"
                  onClick={() => handleSelectSuggestion(item)}
                  className="w-full px-3 py-2 text-left text-[12px] text-ink-900 hover:bg-porcelain-100 cursor-pointer"
                >
                  {item.formattedAddress}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      {geoError ? (
        <p className="text-[12px] font-semibold text-brick-600">{geoError}</p>
      ) : null}

      {/* Interactive OpenStreetMap Tile Canvas */}
      <div className="relative overflow-hidden rounded-[8px] border border-line-300 bg-surface">
        <div
          ref={mapBoxRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          style={{ height: `${mapHeight}px` }}
          className="relative w-full select-none overflow-hidden cursor-crosshair touch-none"
          title="Click to set pin or drag to pan"
        >
          <div
            style={{
              width: `${mapWidth}px`,
              height: `${mapHeight}px`,
              left: "50%",
              top: "50%",
              transform: "translate(-50%, -50%)",
            }}
            className="pointer-events-none absolute"
          >
            {tiles.map((t) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={t.key}
                src={t.url}
                alt=""
                draggable={false}
                style={{
                  left: `${t.left}px`,
                  top: `${t.top}px`,
                  width: "256px",
                  height: "256px",
                }}
                className="absolute max-w-none"
              />
            ))}

            {pinPos ? (
              <div
                style={{
                  left: `${pinPos.x}px`,
                  top: `${pinPos.y}px`,
                  transform: "translate(-50%, -100%)",
                }}
                className="absolute z-10 flex flex-col items-center"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-green-600 text-white">
                  <MapPin className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
            ) : null}
          </div>
        </div>

        <div className="absolute right-2 top-2 z-20 flex flex-col gap-1">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(18, z + 1))}
            aria-label="Zoom in map"
            className="flex h-8 w-8 items-center justify-center rounded-[6px] border border-line-300 bg-surface text-ink-900 hover:border-green-600 cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(5, z - 1))}
            aria-label="Zoom out map"
            className="flex h-8 w-8 items-center justify-center rounded-[6px] border border-line-300 bg-surface text-ink-900 hover:border-green-600 cursor-pointer"
          >
            <Minus className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-300 bg-surface px-2.5 py-1.5 text-[11px] text-slate-600">
          <span>
            {reversing
              ? "Resolving address..."
              : "Click map to drop pin · Drag to pan"}
          </span>
          <span>© OpenStreetMap</span>
        </div>
      </div>

      {/* Location Summary / Editable City & Area */}
      {value ? (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Input
              id="loc-formatted"
              label="Formatted address"
              value={value.formattedAddress ?? ""}
              onChange={(e) =>
                onChange({ ...value, formattedAddress: e.target.value })
              }
            />
          </div>
          <Input
            id="loc-area"
            label="Area / Neighborhood"
            value={value.area ?? ""}
            onChange={(e) => onChange({ ...value, area: e.target.value })}
          />
          <Input
            id="loc-city"
            label="City / District"
            value={value.city ?? ""}
            onChange={(e) => onChange({ ...value, city: e.target.value })}
          />
          <div className="flex items-center justify-between text-[12px] text-slate-600 sm:col-span-2">
            <span>
              Coordinates: {value.latitude.toFixed(5)},{" "}
              {value.longitude.toFixed(5)}
            </span>
            <a
              href={buildGoogleMapsUrl(value.latitude, value.longitude)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-green-600 hover:underline"
            >
              <span>View on Google Maps</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      ) : null}
    </div>
  );
}
