import { NextResponse } from "next/server";
import { displayBorough } from "@/lib/address";

const VIOLATIONS_URL = "https://data.cityofnewyork.us/resource/wvxf-dwi5.json";

// Read the date at request time. The city's answer itself is cached for a day.
export const dynamic = "force-dynamic";

type Row = { housenumber: string; streetname: string; boro: string; n: string };

export async function GET() {
  const since = new Date();
  since.setFullYear(since.getFullYear() - 1);

  const params = new URLSearchParams({
    $select: "buildingid,housenumber,streetname,boro,count(*) as n",
    $where: `inspectiondate>='${since.toISOString().slice(0, 10)}'`,
    $group: "buildingid,housenumber,streetname,boro",
    $order: "n DESC",
    $limit: "6",
  });
  const headers: Record<string, string> = {};
  if (process.env.NYC_OPEN_DATA_APP_TOKEN) headers["X-App-Token"] = process.env.NYC_OPEN_DATA_APP_TOKEN;

  try {
    const res = await fetch(`${VIOLATIONS_URL}?${params}`, {
      headers,
      next: { revalidate: 86400 },
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) throw new Error(`violations ${res.status}`);
    const rows: Row[] = await res.json();
    return NextResponse.json({
      items: rows.map((r) => ({
        housenumber: r.housenumber,
        street: r.streetname,
        borough: displayBorough(r.boro),
        count: Number(r.n),
      })),
    });
  } catch {
    return NextResponse.json({ error: "Could not load the list" }, { status: 502 });
  }
}
