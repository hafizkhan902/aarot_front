import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

interface NominatimAddress {
  suburb?: string;
  neighbourhood?: string;
  quarter?: string;
  city_district?: string;
  town?: string;
  city?: string;
  municipality?: string;
  county?: string;
  state_district?: string;
  state?: string;
  country?: string;
}

interface NominatimItem {
  place_id: number;
  lat: string;
  lon: string;
  display_name: string;
  address?: NominatimAddress;
}

function normalizeNominatimItem(item: NominatimItem) {
  const addr = item.address ?? {};
  const area =
    addr.neighbourhood ||
    addr.suburb ||
    addr.quarter ||
    addr.city_district ||
    "";
  const city =
    addr.city ||
    addr.town ||
    addr.municipality ||
    addr.county ||
    addr.state_district ||
    "";
  const state = addr.state || "";
  const country = addr.country || "";

  return {
    placeId: `osm:${item.place_id}`,
    latitude: Number(item.lat),
    longitude: Number(item.lon),
    formattedAddress: item.display_name,
    area: area || undefined,
    city: city || undefined,
    state: state || undefined,
    country: country || undefined,
  };
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const q = searchParams.get("q")?.trim();
  const lat = searchParams.get("lat")?.trim();
  const lon = searchParams.get("lon")?.trim();

  const headers = {
    "User-Agent": "AarotWholesale/1.0 (https://aarot.local)",
    "Accept-Language": "en",
  };

  try {
    if (q) {
      const url = new URL("https://nominatim.openstreetmap.org/search");
      url.searchParams.set("format", "jsonv2");
      url.searchParams.set("addressdetails", "1");
      url.searchParams.set("limit", "6");
      url.searchParams.set("q", q);

      const res = await fetch(url.toString(), { headers, cache: "no-store" });
      if (!res.ok) {
        return NextResponse.json(
          { message: "Geocoding lookup failed" },
          { status: res.status }
        );
      }
      const data = (await res.json()) as NominatimItem[];
      return NextResponse.json({
        results: Array.isArray(data) ? data.map(normalizeNominatimItem) : [],
      });
    }

    if (lat && lon) {
      const url = new URL("https://nominatim.openstreetmap.org/reverse");
      url.searchParams.set("format", "jsonv2");
      url.searchParams.set("addressdetails", "1");
      url.searchParams.set("lat", lat);
      url.searchParams.set("lon", lon);

      const res = await fetch(url.toString(), { headers, cache: "no-store" });
      if (!res.ok) {
        return NextResponse.json(
          { message: "Reverse geocoding failed" },
          { status: res.status }
        );
      }
      const item = (await res.json()) as NominatimItem;
      return NextResponse.json({
        result: item?.lat && item?.lon ? normalizeNominatimItem(item) : null,
      });
    }

    return NextResponse.json(
      { message: "Provide ?q= or ?lat=&lon=" },
      { status: 400 }
    );
  } catch {
    return NextResponse.json(
      { message: "Unable to reach OpenStreetMap Nominatim service" },
      { status: 502 }
    );
  }
}
