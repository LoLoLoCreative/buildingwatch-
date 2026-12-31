import { NextRequest, NextResponse } from "next/server";
import { displayBorough, normalizeStreet } from "@/lib/address";

// Which building is at this point on the map, under the address HPD files it by.
const CITY = "https://data.cityofnewyork.us/resource";
const REVERSE_URL = "https://geosearch.planninglabs.nyc/v2/reverse";

type Row = { housenumber?: string; streetname?: string; boro?: string; n?: string };
type Feature = {
  properties?: { housenumber?: string; street?: string; borough?: string; addendum?: { pad?: { bin?: string } } };
};

async function load<T>(url: string, params: Record<string, string>, revalidate: number): Promise<T> {
  const headers: Record<string, string> = {};
  if (url.startsWith(CITY) && process.env.NYC_OPEN_DATA_APP_TOKEN) headers["X-App-Token"] = process.env.NYC_OPEN_DATA_APP_TOKEN;
  const res = await fetch(`${url}?${new URLSearchParams(params)}`, { headers, next: { revalidate }, signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`${url} ${res.status}`);
  return res.json();
}

export async function GET(req: NextRequest) {
  const lat = Number(req.nextUrl.searchParams.get("lat"));
  const lng = Number(req.nextUrl.searchParams.get("lng"));
  if (!(lat > 40.3 && lat < 41.1 && lng > -74.6 && lng < -73.3)) return NextResponse.json({ error: "Outside New York City" }, { status: 400 });

  try {
    const { features } = await load<GeoJSON.FeatureCollection>(`${CITY}/5zhs-2jue.geojson`, {
      $select: "the_geom,bin",
      $where: `intersects(the_geom,'POINT(${lng} ${lat})')`,
      $limit: "1",
    }, 604800);
    const shape = features[0] ?? null;
    const bin = String(shape?.properties?.bin ?? "");
    // A number ending in 000000 stands for "no number assigned", so many buildings share it.
    if (!/^[1-5]\d{6}$/.test(bin) || bin.endsWith("000000")) return NextResponse.json({ item: null, shape });

    const since = new Date();
    since.setFullYear(since.getFullYear() - 1);
    const filed = { $select: "housenumber,streetname,boro,count(*) as n", $group: "housenumber,streetname,boro", $order: "n DESC", $limit: "20" };
    const violations = `${CITY}/wvxf-dwi5.json`;
    const [all, recent, registered] = await Promise.all([
      load<Row[]>(violations, { ...filed, $where: `bin='${bin}'` }, 86400),
      load<Row[]>(violations, { ...filed, $where: `bin='${bin}' AND inspectiondate>='${since.toISOString().slice(0, 10)}'` }, 86400),
      load<Row[]>(`${CITY}/kj4p-ruqc.json`, { $select: "housenumber,streetname,boro", $where: `bin='${bin}'`, $limit: "1" }, 604800),
    ]);

    let found = [...all, ...registered].find((r) => r.housenumber && r.streetname && r.boro);
    if (!found) {
      // Not a building HPD tracks, such as an office. The city's address search still knows its name.
      const near = await load<{ features?: Feature[] }>(REVERSE_URL, { "point.lat": String(lat), "point.lon": String(lng), size: "40" }, 604800);
      const p = near.features?.map((f) => f.properties).find((p) => p?.addendum?.pad?.bin === bin && p.housenumber && p.street && p.borough);
      if (p) found = { housenumber: p.housenumber, streetname: normalizeStreet(p.street!), boro: p.borough };
    }
    if (!found) return NextResponse.json({ item: null, shape });

    const count = Number(recent.find((r) => r.housenumber === found.housenumber && r.streetname === found.streetname && r.boro === found.boro)?.n ?? 0);
    return NextResponse.json(
      { item: { housenumber: found.housenumber, street: found.streetname, borough: displayBorough(found.boro!), bin, lat, lng, count }, shape },
      { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" } }
    );
  } catch {
    return NextResponse.json({ error: "Could not look up this building" }, { status: 502 });
  }
}
