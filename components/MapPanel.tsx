"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import type { GeoJSONSource, Map as MapLibre, Marker } from "maplibre-gl";
import { useCallback, useEffect, useRef, useState } from "react";
import { Address, Reported, displayStreet } from "@/lib/address";
import { mapStyle } from "@/lib/mapStyle";

const STREET_ZOOM = 16.2;
const CITY_CENTER: [number, number] = [-73.94, 40.75];

type Located = { lat: number; lng: number };
const located = <T extends Address>(a: T | null | undefined): a is T & Located => a?.lat != null && a?.lng != null;
const isSmall = () => window.matchMedia("(max-width: 760px)").matches;
const label = (a: Address) => `${a.housenumber} ${displayStreet(a.street)}`;

interface Props {
  reported: Reported[] | null;
  /** The building whose page is open. */
  place: Address | null;
  onOpen: (b: Reported) => void;
}

export default function MapPanel({ reported, place, onOpen }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const cardEl = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibre | null>(null);
  const pins = useRef<{ bin?: string; el: HTMLElement; marker: Marker }[]>([]);
  const open = useRef(onOpen);
  const outlined = useRef(new Set<string>());
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [card, setCard] = useState<Reported | null>(null);

  // On the home page the card's building is the current one. On a building page it is that building.
  const current = place ?? card;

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
          el.addEventListener("click", () => {
            if (place) return open.current(b);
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

  // Ring around the current building
  useEffect(() => {
    if (!ready || !map.current) return;
    for (const id of ["ring", "ring-gap"]) map.current.setFilter(id, ["==", ["to-string", ["get", "bin"]], current?.bin ?? ""]);
  }, [ready, current]);

  // Keep the card beside its building
  useEffect(() => {
    const m = map.current;
    if (!m || !card || place || !located(card)) return;
    const follow = () => {
      const el = cardEl.current;
      if (!el || isSmall()) return;
      const { x, y } = m.project([card.lng, card.lat]);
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
  }, [card, place]);

  return (
    <aside className="map-panel" aria-label="Map">
      {failed ? <p className="map-failed muted">The map could not load. Address search still works.</p> : <div ref={box} className="map-canvas" />}
      {ready && !place && !!reported?.length && (
        <button type="button" className="show-all" onClick={showAll}>Show all {reported.length}</button>
      )}
      {card && !place && (
        <div className="map-card" ref={cardEl}>
          <div>
            <b>{label(card)}</b>
            <button type="button" className="close" aria-label="Close" onClick={() => setCard(null)}>
              <svg width="18" height="18" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" /></svg>
            </button>
          </div>
          <p className="muted">{card.count.toLocaleString("en-US")} violations in the past 12 months</p>
          <button type="button" className="primary" onClick={() => onOpen(card)}>View building</button>
        </div>
      )}
    </aside>
  );
}
