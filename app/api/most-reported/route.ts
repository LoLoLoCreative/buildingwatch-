import { connection, NextResponse } from "next/server";
import { displayBorough } from "@/lib/address";

const VIOLATIONS_URL = "https://data.cityofnewyork.us/resource/wvxf-dwi5.json";

// Kept for a day at the edge, then served stale while a fresh list loads, so visitors never wait for the count.
const CACHE = { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" };

type Row = { buildingid: string; housenumber: string; streetname: string; boro: string; n: string };
type Spot = { buildingid: string; bin?: string; latitude?: string; longitude?: string };

async function query<T>(params: Record<string, string>): Promise<T[]> {
  const headers: Record<string, string> = {};
  if (process.env.NYC_OPEN_DATA_APP_TOKEN) headers["X-App-Token"] = process.env.NYC_OPEN_DATA_APP_TOKEN;
  const res = await fetch(`${VIOLATIONS_URL}?${new URLSearchParams(params)}`, {
    headers,
    next: { revalidate: 86400 },
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`violations ${res.status}`);
  return res.json();
}

export async function GET() {
  await connection(); // run per request, so the 12 months end today and not on the day of the build
  const since = new Date();
  since.setFullYear(since.getFullYear() - 1);

  try {
    const rows = await query<Row>({
      $select: "buildingid,housenumber,streetname,boro,count(*) as n",
      $where: `inspectiondate>='${since.toISOString().slice(0, 10)}'`,
      $group: "buildingid,housenumber,streetname,boro",
      $order: "n DESC",
      $limit: "5",
    });
    // Asking for the location inside the count makes the city's query several times slower.
    const spots = await query<Spot>({
      $select: "buildingid,bin,latitude,longitude",
      $where: `buildingid in(${rows.map((r) => `'${Number(r.buildingid)}'`).join(",")}) AND latitude IS NOT NULL`,
      $group: "buildingid,bin,latitude,longitude",
      $limit: "50",
    }).catch((): Spot[] => []); // without a location the list still works

    const items = rows.map((r) => {
      const spot = spots.find((s) => s.buildingid === r.buildingid);
      return {
        housenumber: r.housenumber,
        street: r.streetname,
        borough: displayBorough(r.boro),
        count: Number(r.n),
        bin: spot?.bin,
        lat: spot?.latitude ? Number(spot.latitude) : undefined,
        lng: spot?.longitude ? Number(spot.longitude) : undefined,
      };
    });
    return NextResponse.json({ items }, { headers: CACHE });
  } catch {
    return NextResponse.json({ error: "Could not load the list" }, { status: 502 });
  }
}
