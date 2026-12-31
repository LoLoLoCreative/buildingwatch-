import { NextRequest, NextResponse } from "next/server";
import { Address, normalizeStreet } from "@/lib/address";

const GEOSEARCH_URL = "https://geosearch.planninglabs.nyc/v2/autocomplete";

type Feature = {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    housenumber?: string;
    street?: string;
    borough?: string;
    neighbourhood?: string;
    addendum?: { pad?: { bin?: string } };
  };
};

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim().slice(0, 120) ?? "";
  if (q.length < 3) return NextResponse.json({ items: [] });

  try {
    const res = await fetch(`${GEOSEARCH_URL}?size=12&text=${encodeURIComponent(q)}`, {
      next: { revalidate: 86400 },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) throw new Error(`geosearch ${res.status}`);
    const data: { features?: Feature[] } = await res.json();

    // The city lists one building under several spellings (BROADWAY, B'WAY), so merge them.
    const seen = new Map<string, Address>();
    for (const { properties: p, geometry } of data.features ?? []) {
      if (!p?.housenumber || !p.street || !p.borough) continue;
      const street = normalizeStreet(p.street);
      const key = `${p.housenumber}|${street}|${p.borough}`;
      if (!seen.has(key)) {
        const [lng, lat] = geometry?.coordinates ?? [];
        seen.set(key, {
          housenumber: p.housenumber,
          street,
          borough: p.borough,
          neighborhood: p.neighbourhood,
          bin: p.addendum?.pad?.bin,
          lat,
          lng,
        });
      }
    }
    return NextResponse.json({ items: [...seen.values()].slice(0, 5) });
  } catch {
    return NextResponse.json({ error: "Address lookup is unavailable" }, { status: 502 });
  }
}
