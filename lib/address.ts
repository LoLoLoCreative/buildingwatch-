export type Address = { housenumber: string; street: string; borough: string; neighborhood?: string; bin?: string; lat?: number; lng?: number };
export type Reported = Address & { count: number };

const SUFFIX: Record<string, string> = {
  DR: "DRIVE", ST: "STREET", AVE: "AVENUE", AV: "AVENUE", BLVD: "BOULEVARD", PL: "PLACE", CT: "COURT",
  RD: "ROAD", LN: "LANE", PKWY: "PARKWAY", PKY: "PARKWAY", HWY: "HIGHWAY", EXPY: "EXPRESSWAY",
  EXPWY: "EXPRESSWAY", TER: "TERRACE", TERR: "TERRACE", CIR: "CIRCLE", SQ: "SQUARE",
};
const DIRECTION: Record<string, string> = { N: "NORTH", S: "SOUTH", E: "EAST", W: "WEST" };
export const BOROUGHS = ["Manhattan", "Bronx", "Brooklyn", "Queens", "Staten Island"];

/** "W 104th St" -> "WEST 104 STREET", the spelling HPD and 311 use. */
export function normalizeStreet(name: string): string {
  const words = name
    .toUpperCase()
    .replace(/\bB'?WAY\b/g, "BROADWAY")
    .replace(/\./g, "")
    .replace(/\b(\d+)(ST|ND|RD|TH)\b/g, "$1")
    .trim()
    .split(/\s+/);
  const last = words.length - 1;
  if (last > 0 && DIRECTION[words[0]]) words[0] = DIRECTION[words[0]];
  if (last > 0 && SUFFIX[words[last]]) words[last] = SUFFIX[words[last]];
  return words.join(" ");
}

function ordinal(n: number): string {
  const tens = n % 100;
  if (tens > 10 && tens < 14) return `${n}th`;
  return `${n}${({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th"}`;
}

/** "WEST 104 STREET" -> "West 104th Street" */
export function displayStreet(street: string): string {
  return normalizeStreet(street)
    .toLowerCase()
    .split(" ")
    .map((w) => (/^\d+$/.test(w) ? ordinal(Number(w)) : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ");
}

export function displayBorough(borough: string): string {
  return BOROUGHS.find((b) => b.toLowerCase() === borough.trim().toLowerCase()) ?? borough;
}

/** Reads "280 Riverside Dr, Bronx". The borough is optional. */
export function parseTyped(raw: string): { housenumber: string; street: string; borough?: string } | null {
  const [first, ...rest] = raw.split(",");
  const match = first.trim().match(/^(\d+(?:-\d+)?[A-Za-z]?)\s+(.+)$/);
  if (!match) return null;
  const tail = rest.join(",").toLowerCase();
  return {
    housenumber: match[1].toUpperCase(),
    street: normalizeStreet(match[2]),
    borough: BOROUGHS.find((b) => tail.includes(b.toLowerCase())),
  };
}
