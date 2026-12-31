"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import type { GeoJSONSource, Map as MapLibre, MapMouseEvent, Marker } from "maplibre-gl";
import { useCallback, useEffect, useRef, useState } from "react";
import { Address, Reported, displayStreet } from "@/lib/address";
import { mapStyle } from "@/lib/mapStyle";

const STREET_ZOOM = 16.2;
const CITY_CENTER: [number, number] = [-73.94, 40.75];

type Located = { lat: number; lng: number };
const located = <T extends Address>(a: T | null | undefined): a is T & Located => a?.lat != null && a?.lng != null;
const isSmall = () => window.matchMedia("(max-width: 760px)").matches;
const EMPTY: GeoJSON.FeatureCollection = { type: "FeatureCollection", features: [] };
const label = (a: Address) => `${a.housenumber} ${displayStreet(a.street)}`;

interface Props {
  reported: Reported[] | null;
  /** The building whose page is open. */
  place: Address | null;
  onOpen: (b: Reported) => void;
  /** Any other building, clicked on the map. */
  onOpenPicked: (b: Reported) => void;
}

/** A building clicked on the map: its address is looked up while the card is already open. */
type Pick = { lat: number; lng: number; state: "loading" | "none" | "failed" } | { lat: number; lng: number; state: "found"; item: Reported };

export default function MapPanel({ reported, place, onOpen, onOpenPicked }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const cardEl = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibre | null>(null);
  const pins = useRef<{ bin?: string; el: HTMLElement; marker: Marker }[]>([]);
  const open = useRef(onOpen);
  const outlined = useRef(new Set<string>());
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [card, setCard] = useState<Reported | null>(null);
  const [pick, setPick] = useState<Pick | null>(null);

  // On the home page the card's building is the current one. On a building page it is that building.
  const current = place ?? card;
  const anchor = pick ?? (place ? null : card);

  useEffect(() => { open.current = onOpen; });

  useEffect(() => {
    let gone = false;
    import("maplibre-gl")
      .then(({ default: gl }) => {
        if (gone || !box.current) return;
        const m = new gl.Map({
          container: box.current,
          style: mapStyle,
          center: CITY_CENTER,
          zoom: 10,
          minZoom: 9,
          maxBounds: [[-74.6, 40.3], [-73.3, 41.1]],
          scrollZoom: false,
          dragRotate: false,
          pitchWithRotate: false,
          cooperativeGestures: isSmall(),
          attributionControl: { compact: true },
        });
        m.touchZoomRotate.disableRotation();
        m.addControl(new gl.NavigationControl({ showCompass: false }), "bottom-right");
        // Not "load": pins should work even if tiles are down.
        m.on("style.load", () => {
          if (gone) return;
          m.resize(); // MapLibre misses a size change between creating the map and now, such as a phone being turned
          setReady(true);
        });
        map.current = m;
      })
      .catch(() => !gone && setFailed(true));
    return () => {
      gone = true;
      map.current?.remove();
      map.current = null;
    };
  }, []);

  const goTo = useCallback((a: Address, besideCard: boolean) => {
    const m = map.current;
    if (!m || !located(a)) return;
    const beside = besideCard && !isSmall() && m.getContainer().clientWidth >= 520;
    const view = { center: [a.lng, a.lat] as [number, number], zoom: STREET_ZOOM, offset: [beside ? -150 : 0, 0] as [number, number] };
    // A long flight across the city loads many tiles, so far moves jump.
    if (m.getZoom() > 13 && m.getBounds().contains(view.center)) m.easeTo(view);
    else { m.jumpTo({ center: view.center, zoom: view.zoom }); m.panBy([-view.offset[0], 0], { animate: false }); }
  }, []);

  const showAll = useCallback(() => {
    const spots = (reported ?? []).filter(located);
    if (!map.current || !spots.length) return;
    const lngs = spots.map((s) => s.lng);
    const lats = spots.map((s) => s.lat);
    setCard(null);
    setPick(null);
    map.current.fitBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]], { padding: isSmall() ? 44 : 90, animate: false });
  }, [reported]);

  // Open on the most reported building, as close up as the design shows it.
  useEffect(() => {
    if (!ready || place) return;
    const first = reported?.find(located);
    if (!first) return;
    if (!isSmall()) setCard(first);
    goTo(first, true);
  }, [ready, reported, place, goTo]);

  useEffect(() => {
    if (!ready || !place) return;
    setCard(null);
    setPick(null);
    goTo(place, false);
  }, [ready, place, goTo]);

  // Building outlines
  useEffect(() => {
    const m = map.current;
    if (!ready || !m) return;
    const bins = [...new Set([...(reported ?? []), ...(place ? [place] : [])].map((a) => a.bin).filter(Boolean))] as string[];
    if (!bins.length) return;
    const controller = new AbortController();
    fetch(`/api/footprints?bins=${bins.join(",")}`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((shapes: GeoJSON.FeatureCollection) => {
        m.getSource<GeoJSONSource>("lit")?.setData(shapes);
        outlined.current = new Set(shapes.features.map((f) => String(f.properties?.bin)));
        m.fire("moveend");
      })
      .catch(() => {}); // The square pins stay, so the buildings are still marked.
    return () => controller.abort();
  }, [ready, reported, place]);

  // Pins: buttons for every marked building, drawn as squares until the outline is big enough to see
  useEffect(() => {
    const m = map.current;
    if (!ready || !m) return;
    let gone = false;
    const update = () => {
      const near = m.getZoom() >= 14.5;
      for (const p of pins.current) p.el.classList.toggle("lit", near && !!p.bin && outlined.current.has(p.bin));
    };
    import("maplibre-gl").then(({ default: gl }) => {
      if (gone) return;
      const list = (reported ?? []).filter(located);
      const extra = located(place) && !list.some((b) => b.bin === place.bin) ? [place] : [];
      pins.current = [
        ...list.map((b) => {
          const el = document.createElement("button");
          el.type = "button";
          el.setAttribute("aria-label", `${label(b)}, ${b.borough}, ${b.count.toLocaleString("en-US")} violations`);
          el.addEventListener("click", (e) => {
            e.stopPropagation(); // the map would look up the building underneath
            if (place) return open.current(b);
            setPick(null);
            setCard(b);
            goTo(b, true);
          });
          return { b, el };
        }),
        ...extra.map((b) => ({ b, el: document.createElement("div") })),
      ].map(({ b, el }) => {
        el.classList.add("map-pin");
        const marker = new gl.Marker({ element: el }).setLngLat([b.lng, b.lat]).addTo(m);
        return { bin: b.bin, el, marker };
      });
      update();
      m.on("moveend", update);
    });
    return () => {
      gone = true;
      m.off("moveend", update);
      pins.current.forEach((p) => p.marker.remove());
      pins.current = [];
    };
  }, [ready, reported, place, goTo]);

  // Any building on the map can be clicked
  useEffect(() => {
    const m = map.current;
    if (!ready || !m) return;
    let lookup: AbortController | null = null;
    const hit = (point: MapMouseEvent["point"]) => m.queryRenderedFeatures(point, { layers: ["lit", "buildings"] })[0];
    const hover = (e: MapMouseEvent) => { m.getCanvas().style.cursor = hit(e.point) ? "pointer" : ""; };
    const click = (e: MapMouseEvent) => {
      const feature = hit(e.point);
      if (!feature) return;
      lookup?.abort();
      const known = feature.layer.id === "lit" ? String(feature.properties.bin) : null;
      if (known && known === place?.bin) return setPick(null);
      const top = known ? reported?.find((b) => b.bin === known) : undefined;
      if (top && !place) { setPick(null); return setCard(top); }

      const { lat, lng } = e.lngLat;
      const spot = { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
      const source = m.getSource<GeoJSONSource>("picked");
      source?.setData(EMPTY);
      setCard(null);
      setPick({ ...spot, state: "loading" });
      const controller = (lookup = new AbortController());
      fetch(`/api/building-at?lat=${spot.lat}&lng=${spot.lng}`, { signal: controller.signal })
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then(({ item, shape }: { item: Reported | null; shape: GeoJSON.Feature | null }) => {
          if (item?.bin && item.bin === place?.bin) return setPick(null); // already open
          if (shape && !known) source?.setData({ type: "FeatureCollection", features: [shape] });
          setPick(item ? { ...spot, state: "found", item } : { ...spot, state: "none" });
        })
        .catch(() => { if (!controller.signal.aborted) setPick({ ...spot, state: "failed" }); });
    };
    m.on("click", click);
    m.on("mousemove", hover);
    return () => {
      lookup?.abort();
      m.off("click", click);
      m.off("mousemove", hover);
    };
  }, [ready, reported, place]);

  useEffect(() => {
    if (ready && !pick) map.current?.getSource<GeoJSONSource>("picked")?.setData(EMPTY);
  }, [ready, pick]);

  // Ring around the current building
  useEffect(() => {
    if (!ready || !map.current) return;
    for (const id of ["ring", "ring-gap"]) map.current.setFilter(id, ["==", ["to-string", ["get", "bin"]], current?.bin ?? ""]);
  }, [ready, current]);

  // Keep the card beside its building
  useEffect(() => {
    const m = map.current;
    if (!m || anchor?.lat == null || anchor.lng == null) return;
    const spot: [number, number] = [anchor.lng, anchor.lat];
    const follow = () => {
      const el = cardEl.current;
      if (!el || isSmall()) return;
      const { x, y } = m.project(spot);
      const { clientWidth: w, clientHeight: h } = m.getContainer();
      const beside = w >= 520;
      const left = beside ? x + 60 : x - el.offsetWidth / 2;
      const top = beside ? y - 50 : y + 60;
      const inView = x > -20 && x < w + 20 && y > -20 && y < h + 20;
      el.style.visibility = inView ? "visible" : "hidden";
      el.style.left = `${Math.max(12, Math.min(left, w - el.offsetWidth - 12))}px`;
      el.style.top = `${Math.max(12, Math.min(top, h - el.offsetHeight - 12))}px`;
    };
    follow();
    m.on("move", follow);
    m.on("resize", follow);
    return () => {
      m.off("move", follow);
      m.off("resize", follow);
    };
  }, [anchor]);

  return (
    <aside className="map-panel" aria-label="Map">
      {failed ? <p className="map-failed muted">The map could not load. Address search still works.</p> : <div ref={box} className="map-canvas" />}
      {ready && !place && !!reported?.length && (
        <button type="button" className="show-all" onClick={showAll}>Show all {reported.length}</button>
      )}
      {anchor && (
        <div className="map-card" ref={cardEl} aria-live="polite">
          <div>
            <b>{!pick ? card && label(card) : pick.state === "found" ? label(pick.item) : pick.state === "loading" ? "Finding address" : pick.state === "none" ? "No address found" : "Could not look this up"}</b>
            <button type="button" className="close" aria-label="Close" onClick={() => { setCard(null); setPick(null); }}>
              <svg width="18" height="18" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" /></svg>
            </button>
          </div>
          {pick && pick.state !== "found" ? (
            <p className="muted">{pick.state === "loading" ? "One moment" : pick.state === "none" ? "Try typing the address in the search box." : "Try again in a minute."}</p>
          ) : (
            <CardBody b={pick?.state === "found" ? pick.item : card!} onOpen={pick ? onOpenPicked : onOpen} />
          )}
        </div>
      )}
    </aside>
  );
}

function CardBody({ b, onOpen }: { b: Reported; onOpen: (b: Reported) => void }) {
  return (
    <>
      <p className="muted">{b.count ? `${b.count.toLocaleString("en-US")} ${b.count === 1 ? "violation" : "violations"}` : "No violations"} in the past 12 months</p>
      <button type="button" className="primary" onClick={() => onOpen(b)}>View building</button>
    </>
  );
}
