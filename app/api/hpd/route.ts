import { NextRequest, NextResponse } from "next/server";
import { normalizeStreet } from "@/lib/address";

const VIOLATIONS_URL = "https://data.cityofnewyork.us/resource/wvxf-dwi5.json";
// uwyv-629c is now restricted; use public 311 Service Requests filtered by agency=HPD
const COMPLAINTS_311_URL = "https://data.cityofnewyork.us/resource/erm2-nwe9.json";

function soqlEscape(s: string) {
  return s.replace(/'/g, "''");
}

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const housenumber = searchParams.get("housenumber")?.trim().toUpperCase() ?? "";
  const streetRaw = searchParams.get("streetname")?.trim().toUpperCase() ?? "";
  const borough = searchParams.get("borough")?.trim().toUpperCase() ?? "";

  if (!housenumber || !streetRaw || !borough) {
    return NextResponse.json({ error: "Missing parameters" }, { status: 400 });
  }

  const streetname = normalizeStreet(streetRaw);

  const headers: Record<string, string> = {};
  if (process.env.NYC_OPEN_DATA_APP_TOKEN) {
    headers["X-App-Token"] = process.env.NYC_OPEN_DATA_APP_TOKEN;
  }

  const hn = soqlEscape(housenumber);
  const sn = soqlEscape(streetname);
  const bo = soqlEscape(borough);

  const violationsWhere =
    `housenumber='${hn}' AND streetname='${sn}' AND boro='${bo}'`;
  // 311: agency=HPD, match street_name and incident_address starts with house number
  const complaintsWhere =
    `agency='HPD' AND upper(street_name)='${sn}' AND borough='${bo}' AND incident_address like '${hn} %'`;

  const violationFields = "novdescription,class,inspectiondate,currentstatus,violationstatus";
  const complaintFields = "complaint_type,descriptor,descriptor_2,created_date,status";

  const [violRes, compRes] = await Promise.all([
    fetch(
      `${VIOLATIONS_URL}?$select=${violationFields}&$where=${encodeURIComponent(violationsWhere)}&$limit=5000&$order=inspectiondate DESC`,
      { headers, next: { revalidate: 3600 } }
    ),
    fetch(
      `${COMPLAINTS_311_URL}?$select=${complaintFields}&$where=${encodeURIComponent(complaintsWhere)}&$limit=5000&$order=created_date DESC`,
      { headers, next: { revalidate: 3600 } }
    ),
  ]);

  if (!violRes.ok || !compRes.ok) {
    const detail = !violRes.ok
      ? `violations ${violRes.status}`
      : `complaints ${compRes.status}`;
    return NextResponse.json({ error: `HPD API error: ${detail}` }, { status: 502 });
  }

  const [violations, complaints] = await Promise.all([violRes.json(), compRes.json()]);
  return NextResponse.json({ violations, complaints });
}
