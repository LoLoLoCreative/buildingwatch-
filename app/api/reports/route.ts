import { createHmac } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { BOROUGHS, displayBorough, normalizeStreet } from "@/lib/address";
import { CATEGORY_NAMES, CategoryName } from "@/lib/categories";
import { isReadyMadeTitle, NeighborReport } from "@/lib/reports";

const DAILY_LIMIT = 5;

type Row = Omit<NeighborReport, "title"> & { title: string; status: "new" | "approved" | "hidden" };

/** Server only. The key is never sent to the browser. */
function database() {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return null;
  const headers: Record<string, string> = { apikey: key, "Content-Type": "application/json" };
  if (key.startsWith("eyJ")) headers.Authorization = `Bearer ${key}`; // older service_role keys
  return {
    key,
    request: (query: string, init: RequestInit = {}) =>
      fetch(`${url}/rest/v1/reports${query}`, {
        ...init,
        headers: { ...headers, ...(init.headers as Record<string, string>) },
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      }),
  };
}

function readBuilding(housenumber: unknown, street: unknown, borough: unknown) {
  if (typeof housenumber !== "string" || typeof street !== "string" || typeof borough !== "string") return null;
  const building = {
    housenumber: housenumber.trim().toUpperCase(),
    street: normalizeStreet(street),
    borough: displayBorough(borough),
  };
  const valid =
    /^\d[\dA-Z-]{0,9}$/.test(building.housenumber) &&
    building.street.length > 1 && building.street.length <= 80 &&
    BOROUGHS.includes(building.borough);
  return valid ? building : null;
}

/** Text a neighbor typed stays private until it is approved. The category always shows. */
function toPublic(row: Row): NeighborReport {
  const approved = row.status === "approved";
  return {
    id: row.id,
    created_at: row.created_at,
    category: row.category,
    title: approved || isReadyMadeTitle(row.category, row.title) ? row.title : null,
    description: approved ? row.description : null,
  };
}

const FIELDS = "id,created_at,category,title,description,status";

export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const building = readBuilding(p.get("housenumber"), p.get("street"), p.get("borough"));
  if (!building) return NextResponse.json({ error: "Missing or invalid address" }, { status: 400 });

  const db = database();
  if (!db) return NextResponse.json({ enabled: false, reports: [] });

  const query = new URLSearchParams({
    select: FIELDS,
    housenumber: `eq.${building.housenumber}`,
    street: `eq.${building.street}`,
    borough: `eq.${building.borough}`,
    status: "neq.hidden",
    order: "created_at.desc",
    limit: "50",
  });
  try {
    const res = await db.request(`?${query}`);
    if (!res.ok) throw new Error(`database ${res.status}`);
    const rows: Row[] = await res.json();
    return NextResponse.json({ enabled: true, reports: rows.map(toPublic) });
  } catch (e) {
    console.error("Could not read reports", e);
    return NextResponse.json({ error: "Could not load reports" }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid report" }, { status: 400 });

  if (body.website) return NextResponse.json({ report: null }); // a bot filled in the hidden field

  const building = readBuilding(body.housenumber, body.street, body.borough);
  const category = CATEGORY_NAMES.find((c) => c === body.category) as CategoryName | undefined;
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const description = typeof body.description === "string" ? body.description.trim() : "";
  if (!building || !category || !title || title.length > 80 || description.length > 1000) {
    return NextResponse.json({ error: "Choose a category and add a short title." }, { status: 400 });
  }

  const db = database();
  if (!db) return NextResponse.json({ error: "Reports are not open yet. Your report was not saved." }, { status: 503 });

  // A one-way code for the sender's network, used only to limit reports per day.
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  const sender = createHmac("sha256", db.key).update(ip).digest("hex");

  try {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const recent = await db.request(
      `?${new URLSearchParams({ select: "id", sender: `eq.${sender}`, created_at: `gte.${since}`, limit: String(DAILY_LIMIT) })}`
    );
    if (!recent.ok) throw new Error(`database ${recent.status}`);
    if ((await recent.json()).length >= DAILY_LIMIT) {
      return NextResponse.json({ error: "You have reached today's limit of 5 reports. Try again tomorrow." }, { status: 429 });
    }

    const saved = await db.request(`?select=${FIELDS}`, {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({ ...building, category, title, description: description || null, sender }),
    });
    if (!saved.ok) throw new Error(`database ${saved.status}`);
    const [row]: Row[] = await saved.json();
    return NextResponse.json({ report: toPublic(row) }, { status: 201 });
  } catch (e) {
    console.error("Could not save report", e);
    return NextResponse.json({ error: "Your report was not saved. Try again in a minute." }, { status: 502 });
  }
}
