import type { StyleSpecification } from "maplibre-gl";

const EMPTY = { type: "FeatureCollection" as const, features: [] };
const FONT = ["Noto Sans Regular"];
const NAME: ["coalesce", ["get", string], ["get", string]] = ["coalesce", ["get", "name:en"], ["get", "name"]];

/** Gray city, no color except the buildings that need attention. Tiles: OpenFreeMap, no key needed. */
export const mapStyle: StyleSpecification = {
  version: 8,
  glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
  sources: {
    city: { type: "vector", url: "https://tiles.openfreemap.org/planet" },
    lit: { type: "geojson", data: EMPTY },
    picked: { type: "geojson", data: EMPTY },
  },
  layers: [
    { id: "ground", type: "background", paint: { "background-color": "#e9eded" } },
    { id: "park", type: "fill", source: "city", "source-layer": "park", paint: { "fill-color": "#dde4e2" } },
    { id: "water", type: "fill", source: "city", "source-layer": "water", paint: { "fill-color": "#c5d0d4" } },
    {
      id: "roads", type: "line", source: "city", "source-layer": "transportation",
      filter: ["in", ["get", "class"], ["literal", ["motorway", "trunk", "primary", "secondary", "tertiary", "minor"]]],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": "#f8fafa",
        "line-width": ["interpolate", ["exponential", 1.6], ["zoom"], 10, ["match", ["get", "class"], ["motorway", "trunk", "primary"], 1.4, 0.3], 17, ["match", ["get", "class"], ["motorway", "trunk", "primary"], 18, 11]],
      },
    },
    { id: "buildings", type: "fill", source: "city", "source-layer": "building", minzoom: 13, paint: { "fill-color": "#cfd6d7", "fill-outline-color": "#e9eded" } },
    { id: "picked-ring", type: "line", source: "picked", paint: { "line-color": "#1f2326", "line-width": 11 } },
    { id: "picked-gap", type: "line", source: "picked", paint: { "line-color": "#e9eded", "line-width": 7 } },
    { id: "picked", type: "fill", source: "picked", paint: { "fill-color": "#8d9799" } },
    { id: "ring", type: "line", source: "lit", filter: ["==", ["get", "bin"], ""], paint: { "line-color": "#1f2326", "line-width": 11 } },
    { id: "ring-gap", type: "line", source: "lit", filter: ["==", ["get", "bin"], ""], paint: { "line-color": "#e9eded", "line-width": 7 } },
    { id: "lit", type: "fill", source: "lit", paint: { "fill-color": "#d9480f" } },
    {
      id: "street-names", type: "symbol", source: "city", "source-layer": "transportation_name", minzoom: 13.5,
      layout: { "symbol-placement": "line", "text-field": NAME, "text-font": FONT, "text-size": 12, "symbol-spacing": 320 },
      paint: { "text-color": "#545b5f", "text-halo-color": "#f8fafa", "text-halo-width": 1.5 },
    },
    {
      id: "area-names", type: "symbol", source: "city", "source-layer": "place", maxzoom: 14.5,
      filter: ["in", ["get", "class"], ["literal", ["suburb", "borough", "quarter", "neighbourhood"]]],
      layout: { "text-field": NAME, "text-font": FONT, "text-size": 13 },
      paint: { "text-color": "#545b5f", "text-halo-color": "#e9eded", "text-halo-width": 1.5 },
    },
  ],
};
