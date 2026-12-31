"use client";

import { useEffect, useRef, useState } from "react";
import AddressSearch from "@/components/AddressSearch";
import IssueForm from "@/components/IssueForm";
import ResultsChart from "@/components/ResultsChart";
import { Address, displayBorough, displayStreet } from "@/lib/address";
import { buildCategoryCounts } from "@/lib/categories";
import { posthog } from "@/lib/posthog";
import { NeighborReport } from "@/lib/reports";

type Reported = Address & { count: number };
type ResultData = {
  violations: Record<string, string>[];
  complaints: Record<string, string>[];
  address: string;
  building: Address;
};
type IssueItem = { kind: string; label: string; date: string; status: string; open: boolean };

const isOpen = (status = "") => !/clos|dismiss/i.test(status);
const sentence = (s: string) => {
  const t = s.toLowerCase().replace(/\b(\d+[a-z])\b/g, (m) => m.toUpperCase());
  return t.charAt(0).toUpperCase() + t.slice(1);
};
/** Drops the legal citation HPD puts in front of each description. */
const readable = (s: string) =>
  sentence(
    s
      .replace(/^§\s*[\d\-., ]+(?:ADM CODE|HMC:)\s*/i, "")
      .replace(/^§[^:]{0,120}:\s*/, "")
      .replace(/''/g, '"')
      .trim()
  );

function listIssues({ violations, complaints }: ResultData): IssueItem[] {
  return [
    ...violations.map((v) => ({
      kind: `Violation, class ${v["class"] ?? "unknown"}`,
      label: v.novdescription ? readable(v.novdescription) : "No description",
      date: v.inspectiondate?.slice(0, 10) ?? "",
      status: sentence(v.currentstatus ?? "Unknown"),
      open: isOpen(v.violationstatus ?? v.currentstatus),
    })),
    ...complaints.map((c) => ({
      kind: "Complaint",
      label: sentence([c.complaint_type, c.descriptor, c.descriptor_2].filter(Boolean).join(", ")) || "No description",
      date: c.created_date?.slice(0, 10) ?? "",
      status: sentence(c.status ?? "Unknown"),
      open: isOpen(c.status),
    })),
  ].sort((a, b) => b.date.localeCompare(a.date));
}

export default function Home() {
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ResultData | null>(null);
  const [reported, setReported] = useState<Reported[] | null>(null);
  const [reportedFailed, setReportedFailed] = useState(false);

  useEffect(() => {
    fetch("/api/most-reported")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => setReported(d.items ?? []))
      .catch(() => setReportedFailed(true));
  }, []);

  async function search(a: Address) {
    const address = `${a.housenumber} ${displayStreet(a.street)}, ${displayBorough(a.borough)}`;
    setLoading(address);
    setError(null);
    setResult(null);
    window.scrollTo(0, 0);
    try {
      const params = new URLSearchParams({ housenumber: a.housenumber, streetname: a.street, borough: a.borough.toUpperCase() });
      const res = await fetch(`/api/hpd?${params}`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      setResult({ violations: data.violations ?? [], complaints: data.complaints ?? [], address, building: { housenumber: a.housenumber, street: a.street, borough: a.borough } });
    } catch {
      setError(`Could not load ${address}. Try again in a minute.`);
    } finally {
      setLoading(null);
    }
  }

  const goHome = () => { setResult(null); setError(null); };

  return (
    <>
      <header className="site-header">
        <button type="button" onClick={goHome}>BuildingPulse</button>
      </header>

      {loading && (
        <main className="split">
          <section className="pane" role="status">
            <h1 className="address">{loading}</h1>
            <p className="muted">Loading HPD records</p>
          </section>
          <div className="pane ground" />
        </main>
      )}

      {result && !loading && <Results result={result} onBack={goHome} />}

      {!result && !loading && (
        <main className="split">
          <section className="pane">
            <h1 className="headline">See what’s going on in any building.</h1>
            <p className="intro muted">HPD violations and complaints for every New York City address, in one place.</p>
            <AddressSearch
              onSelect={(a, typed) => {
                posthog.capture("address_searched", { address: typed, borough: a.borough });
                search(a);
              }}
            />
            {error && <p role="alert">{error}</p>}
          </section>

          <section className="pane ground">
            <h2>Most reported buildings</h2>
            <p className="muted">HPD violations in the past 12 months</p>
            {reportedFailed ? (
              <p className="list-note">The list could not load. Address search still works.</p>
            ) : (
              <ol className="reported" aria-busy={!reported}>
                {(reported ?? Array<null>(6).fill(null)).map((b, i) => (
                  <li key={i}>
                    {b ? (
                      <button
                        type="button"
                        onClick={() => {
                          posthog.capture("featured_building_clicked", { address: `${b.housenumber} ${b.street}`, borough: b.borough });
                          search(b);
                        }}
                      >
                        <span>
                          <b>{b.housenumber} {displayStreet(b.street)}</b>
                          <span className="muted">{b.borough}</span>
                        </span>
                        <span>{b.count.toLocaleString("en-US")} violations</span>
                      </button>
                    ) : (
                      <span className="placeholder" />
                    )}
                  </li>
                ))}
              </ol>
            )}
          </section>
        </main>
      )}
    </>
  );
}

function Results({ result, onBack }: { result: ResultData; onBack: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);

  const [reports, setReports] = useState<NeighborReport[]>([]);
  const [reporting, setReporting] = useState<"loading" | "ready" | "off" | "failed">("loading");
  const { building } = result;
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/reports?${new URLSearchParams({ housenumber: building.housenumber, street: building.street, borough: building.borough })}`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => { setReports(d.reports); setReporting(d.enabled ? "ready" : "off"); })
      .catch(() => { if (!controller.signal.aborted) setReporting("failed"); });
    return () => controller.abort();
  }, [building]);

  const issues = listIssues(result);
  const openCount = issues.filter((i) => i.open).length;
  const n = (x: number) => x.toLocaleString("en-US");

  return (
    <main className="split">
      <section className="pane">
        <button type="button" className="text-button" onClick={onBack}>Back to search</button>
        <h1 className="address" ref={heading} tabIndex={-1}>{result.address}</h1>
        {issues.length === 0 ? (
          <p className="muted">No HPD violations or complaints on record for this address.</p>
        ) : (
          <>
            <p className="muted">{n(issues.length)} {issues.length === 1 ? "issue" : "issues"} on record, {n(openCount)} still open</p>
            <ResultsChart counts={buildCategoryCounts(result.violations, result.complaints)} />
            <details className="issues">
              <summary>{issues.length > 100 ? `Latest 100 of ${n(issues.length)} issues` : `All issues (${issues.length})`}</summary>
              <ul>
                {issues.slice(0, 100).map((item, i) => (
                  <li key={i}>
                    <p>{item.label}</p>
                    <p className="muted">
                      {item.kind}{item.date && `, ${item.date}`}
                      <span className={item.open ? "status open" : "status"}>{item.status}</span>
                    </p>
                  </li>
                ))}
              </ul>
            </details>
          </>
        )}
      </section>

      <section className="pane ground">
        {reports.length > 0 && (
          <div className="neighbor-reports">
            <h2>Neighbor reports</h2>
            <p className="muted">From people on this site, not verified by the city</p>
            <ul>
              {reports.map((r) => (
                <li key={r.id}>
                  <b>{r.title ?? r.category}</b>
                  {r.description && <p>{r.description}</p>}
                  <p className="muted">{r.title ? `${r.category}, ` : ""}{r.created_at.slice(0, 10)}</p>
                </li>
              ))}
            </ul>
          </div>
        )}
        <h2>Report an issue</h2>
        {reporting === "off" || reporting === "failed" ? (
          <p className="muted">
            {reporting === "off" ? "Neighbor reports are not open yet." : "Neighbor reports could not load."} To report a problem to the city, call 311.
          </p>
        ) : (
          <>
            <p className="muted form-intro">Something wrong with this building? Let neighbors know.</p>
            <IssueForm building={building} address={result.address} onSaved={(r) => setReports((all) => [r, ...all])} />
          </>
        )}
      </section>
    </main>
  );
}
