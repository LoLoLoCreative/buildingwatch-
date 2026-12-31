import { NextRequest, NextResponse } from "next/server";

// NYC Open Data, Building Footprints. A BIN is the city's number for one building.
const FOOTPRINTS_URL = "https://data.cityofnewyork.us/resource/5zhs-2jue.geojson";

export async function GET(req: NextRequest) {
  const bins = (req.nextUrl.searchParams.get("bins") ?? "").split(",").filter((b) => /^[1-5]\d{6}$/.test(b)).slice(0, 10);
  if (!bins.length) return NextResponse.json({ type: "FeatureCollection", features: [] });

  const params = new URLSearchParams({
    $select: "the_geom,bin",
    $where: `bin in(${bins.map((b) => `'${b}'`).join(",")})`,
    $limit: "20",
  });
  const headers: Record<string, string> = {};
  if (process.env.NYC_OPEN_DATA_APP_TOKEN) headers["X-App-Token"] = process.env.NYC_OPEN_DATA_APP_TOKEN;

  try {
    const res = await fetch(`${FOOTPRINTS_URL}?${params}`, {
      headers,
      next: { revalidate: 604800 },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw new Error(`footprints ${res.status}`);
    const { features } = await res.json();
    return NextResponse.json({ type: "FeatureCollection", features }, {
      headers: { "Cache-Control": "public, s-maxage=604800, stale-while-revalidate=2592000" },
    });
  } catch {
    return NextResponse.json({ error: "Could not load building outlines" }, { status: 502 });
  }
}
