// src/App.tsx
import { useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, TileLayer, GeoJSON, useMap } from "react-leaflet";
import * as L from "leaflet";
import "leaflet/dist/leaflet.css";
import "leaflet.heat";
import Stats from "stats.js";

/**
 * Utilities: random helpers
 */
function rand(min: number, max: number) {
  return Math.random() * (max - min) + min;
}
function randLon() {
  return rand(-180, 180);
}
function randLat() {
  return rand(-85, 85); // avoid poles singularities a bit
}

/**
 * Heavy data generators
 * NOTE: These are intentionally extreme. Adjust numbers if your browser dies immediately.
 */
function generateHeavyPoints(count = 100_000) {
  const features: any[] = [];
  const heat: [number, number, number][] = [];
  for (let i = 0; i < count; i++) {
    const lon = randLon();
    const lat = randLat();
    const intensity = Math.random();
    features.push({
      type: "Feature",
      geometry: { type: "Point", coordinates: [lon, lat] },
      properties: { id: i },
    });
    heat.push([lat, lon, intensity]);
  }
  return {
    geojson: { type: "FeatureCollection", features },
    heat,
  };
}

function generateHeavyLines(count = 30_000, segments = 12) {
  const features: any[] = [];
  for (let i = 0; i < count; i++) {
    const coords: [number, number][] = [];
    const startLon = randLon();
    const startLat = randLat();
    for (let s = 0; s < segments; s++) {
      coords.push([
        startLon + (Math.random() - 0.5) * 12,
        startLat + (Math.random() - 0.5) * 12,
      ]);
    }
    features.push({
      type: "Feature",
      geometry: { type: "LineString", coordinates: coords },
      properties: { id: i },
    });
  }
  return { type: "FeatureCollection", features };
}

function generateHeavyPolygons(count = 12_000, vertices = 80) {
  const features: any[] = [];
  for (let i = 0; i < count; i++) {
    const lon = randLon();
    const lat = randLat();
    const ring: [number, number][] = [];
    for (let v = 0; v < vertices; v++) {
      ring.push([
        lon + (Math.random() - 0.5) * 6,
        lat + (Math.random() - 0.5) * 6,
      ]);
    }
    ring.push(ring[0]); // close
    features.push({
      type: "Feature",
      geometry: { type: "Polygon", coordinates: [ring] },
      properties: { id: i },
    });
  }
  return { type: "FeatureCollection", features };
}

/**
 * Extra: clustered points generator (to hit heatmap harder)
 */
function generateClusteredPoints(total = 80_000, clusters = 30, spread = 2.5) {
  const features: any[] = [];
  const heat: [number, number, number][] = [];
  const centers = Array.from({ length: clusters }).map(() => ({
    lon: randLon(),
    lat: randLat(),
  }));
  for (let i = 0; i < total; i++) {
    const c = centers[i % clusters];
    const lon = c.lon + (Math.random() - 0.5) * spread;
    const lat = c.lat + (Math.random() - 0.5) * spread;
    const intensity = Math.random() * 0.7 + 0.3;
    features.push({
      type: "Feature",
      geometry: { type: "Point", coordinates: [lon, lat] },
      properties: { id: i },
    });
    heat.push([lat, lon, intensity]);
  }
  return {
    geojson: { type: "FeatureCollection", features },
    heat,
  };
}

/**
 * Heatmap Layer (leaflet.heat)
 */
function HeatmapLayer({
                        points,
                        radius = 18,
                        blur = 15,
                        maxZoom = 5,
                        animate = false,
                        jitter = 0.15,
                      }: {
  points: [number, number, number][];
  radius?: number;
  blur?: number;
  maxZoom?: number;
  animate?: boolean;
  jitter?: number;
}) {
  const map = useMap();
  const heatRef = useRef<L.HeatLayer | null>(null);
  const basePointsRef = useRef(points);

  useEffect(() => {
    // @ts-ignore leaflet.heat augments L
    const heat: L.HeatLayer = (L as any).heatLayer(points, {
      radius,
      blur,
      maxZoom,
    });
    heat.addTo(map);
    heatRef.current = heat;

    let raf = 0;
    let t = 0;

    const animateLoop = () => {
      if (!heatRef.current) return;
      t += 1;
      // small jitter to force repaints
      const jittered =
        !animate
          ? basePointsRef.current
          : basePointsRef.current.map(([lat, lon, val]) => [
            lat + (Math.random() - 0.5) * jitter,
            lon + (Math.random() - 0.5) * jitter,
            val,
          ]);
      heatRef.current.setLatLngs(jittered as any);
      raf = requestAnimationFrame(animateLoop);
    };

    raf = requestAnimationFrame(animateLoop);

    return () => {
      cancelAnimationFrame(raf);
      heat.remove();
      heatRef.current = null;
    };
  }, [map, points, radius, blur, maxZoom, animate, jitter]);

  return null;
}

/**
 * DOM Markers Layer using GeoJSON (expensive on purpose)
 */
function DomMarkersLayer({ data, enabled }: { data: any; enabled: boolean }) {
  if (!enabled) return null;
  return (
    <GeoJSON
      data={data as any}
      pointToLayer={(_, latlng) =>
        L.marker(latlng, {
          // Using a simple DivIcon to force DOM work
          icon: L.divIcon({
            className: "stress-div-icon",
            html:
              '<div style="width:8px;height:8px;border-radius:50%;background:#222;outline:2px solid rgba(255,0,0,0.6)"></div>',
            iconSize: [8, 8],
          }),
        })
      }
    />
  );
}

/**
 * Simple FPS overlay via stats.js
 */
function useStats() {
  useEffect(() => {
    const stats = new Stats();
    stats.showPanel(0);
    stats.dom.style.position = "fixed";
    stats.dom.style.left = "0";
    stats.dom.style.top = "0";
    stats.dom.style.zIndex = "9999";
    document.body.appendChild(stats.dom);

    let raf = 0;
    const loop = () => {
      stats.begin();
      stats.end();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      stats.dom.remove();
    };
  }, []);
}

/**
 * Optional: tiny map pan animation to enforce continuous re-render
 */
function useMapPanAnimation(enabled: boolean) {
  const map = useMap();
  useEffect(() => {
    if (!enabled) return;
    let raf = 0;
    let dir = 1;
    const step = () => {
      try {
        map.panBy([dir * 0.5, dir * 0.2], { animate: false });
        if (Math.random() > 0.98) dir *= -1; // flip sometimes
      } catch {
        // ignore
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [enabled, map]);
}

/**
 * Stress Test App
 */
export default function App() {
  // Massive datasets
  const pointsA = useMemo(() => generateHeavyPoints(100_000), []);
  const clusters = useMemo(() => generateClusteredPoints(80_000, 30, 2.5), []);
  const lines = useMemo(() => generateHeavyLines(30_000, 12), []);
  const polygons = useMemo(() => generateHeavyPolygons(12_000, 80), []);

  // Separate GeoJSON for DOM markers (subset to avoid instant crash)
  const domMarkers = useMemo(
    () => generateHeavyPoints(20_000).geojson,
    []
  );

  // Layer toggles
  const [showCirclePoints, setShowCirclePoints] = useState(false);
  const [showDomMarkers, setShowDomMarkers] = useState(false);
  const [showLines, setShowLines] = useState(false);
  const [showPolygons, setShowPolygons] = useState(false);
  const [showHeat1, setShowHeat1] = useState(false);
  const [showHeat2, setShowHeat2] = useState(false);
  const [showExtraTiles, setShowExtraTiles] = useState(false);
  const [animateHeatAndMap, setAnimateHeatAndMap] = useState(false);

  useStats();

  return (
    <div style={{ width: "100vw", height: "100vh" }}>
      {/* Controls */}
      <div
        style={{
          position: "fixed",
          right: 12,
          top: 12,
          zIndex: 10000,
          background: "rgba(255,255,255,0.92)",
          padding: "10px 12px",
          borderRadius: 10,
          boxShadow: "0 4px 18px rgba(0,0,0,.15)",
          fontFamily: "ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
          maxWidth: 320,
          color: 'black'
        }}
      >
        <strong>Leaflet Stress Test</strong>
        <div style={{ fontSize: 12, marginTop: 8, lineHeight: 1.35 }}>
          Toggle layers one by one. DOM markers + polygons are very expensive.
        </div>
        <hr />
        <label style={{ display: "block", marginBottom: 6 }}>
          <input
            type="checkbox"
            checked={showCirclePoints}
            onChange={(e) => setShowCirclePoints(e.target.checked)}
          />{" "}
          100k Canvas circle points
        </label>
        <label style={{ display: "block", marginBottom: 6 }}>
          <input
            type="checkbox"
            checked={showDomMarkers}
            onChange={(e) => setShowDomMarkers(e.target.checked)}
          />{" "}
          20k DOM markers (very heavy)
        </label>
        <label style={{ display: "block", marginBottom: 6 }}>
          <input
            type="checkbox"
            checked={showLines}
            onChange={(e) => setShowLines(e.target.checked)}
          />{" "}
          30k lines (12 segments)
        </label>
        <label style={{ display: "block", marginBottom: 6 }}>
          <input
            type="checkbox"
            checked={showPolygons}
            onChange={(e) => setShowPolygons(e.target.checked)}
          />{" "}
          12k polygons × 80 vertices
        </label>
        <label style={{ display: "block", marginBottom: 6 }}>
          <input
            type="checkbox"
            checked={showHeat1}
            onChange={(e) => setShowHeat1(e.target.checked)}
          />{" "}
          Heatmap A (100k points)
        </label>
        <label style={{ display: "block", marginBottom: 6 }}>
          <input
            type="checkbox"
            checked={showHeat2}
            onChange={(e) => setShowHeat2(e.target.checked)}
          />{" "}
          Heatmap B (80k clustered)
        </label>
        <label style={{ display: "block", marginBottom: 6 }}>
          <input
            type="checkbox"
            checked={showExtraTiles}
            onChange={(e) => setShowExtraTiles(e.target.checked)}
          />{" "}
          Extra tile overlays (x3)
        </label>
        <label style={{ display: "block" }}>
          <input
            type="checkbox"
            checked={animateHeatAndMap}
            onChange={(e) => setAnimateHeatAndMap(e.target.checked)}
          />{" "}
          Animate heat + micro-pan map
        </label>
      </div>

      <MapContainer
        center={[0, 0]}
        zoom={2}
        minZoom={1}
        worldCopyJump
        preferCanvas
        style={{ width: "100%", height: "100%" }}
      >
        <BaseTiles />
        {showExtraTiles && <ExtraTiles />}

        {/* Circle points (Canvas renderer) */}
        {showCirclePoints && (
          <GeoJSON
            data={pointsA.geojson as any}
            pointToLayer={(_, latlng) =>
              L.circleMarker(latlng, {
                radius: 3,
                color: "#d33",
                fillColor: "#f55",
                fillOpacity: 0.6,
                weight: 0.5,
              })}
          />
        )}

        {/* DOM markers (DivIcon) */}
        <DomMarkersLayer data={domMarkers} enabled={showDomMarkers} />

        {/* Lines */}
        {showLines && (
          <GeoJSON
            data={lines as any}
            style={() => ({
              color: "#2a6",
              weight: 1,
              opacity: 0.9,
            })}
          />
        )}

        {/* Polygons */}
        {showPolygons && (
          <GeoJSON
            data={polygons as any}
            style={() => ({
              color: "#2563eb",
              weight: 1,
              fillColor: "#60a5fa",
              fillOpacity: 0.25,
            })}
          />
        )}

        {/* Heatmaps */}
        {showHeat1 && (
          <HeatmapWrapper
            points={pointsA.heat}
            animate={animateHeatAndMap}
            radius={20}
            blur={18}
          />
        )}
        {showHeat2 && (
          <HeatmapWrapper
            points={clusters.heat}
            animate={animateHeatAndMap}
            radius={28}
            blur={22}
          />
        )}

        {/* Optional micro-pan animation to force continuous repaint */}
        <PanAnimator enabled={animateHeatAndMap} />
      </MapContainer>
    </div>
  );
}

/**
 * Base OSM tiles
 */
function BaseTiles() {
  return (
    <TileLayer
      attribution='&copy; OpenStreetMap contributors'
      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
    />
  );
}

/**
 * Extra raster overlays to add overdraw cost
 */
function ExtraTiles() {
  return (
    <>
      <TileLayer
        opacity={0.35}
        // OSM HOT
        url="https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png"
      />
      <TileLayer
        opacity={0.25}
        // Stamen Toner Lite
        url="https://stamen-tiles.a.ssl.fastly.net/toner-lite/{z}/{x}/{y}.png"
      />
      <TileLayer
        opacity={0.25}
        // Stamen Terrain (partial coverage)
        url="https://stamen-tiles.a.ssl.fastly.net/terrain/{z}/{x}/{y}.jpg"
      />
    </>
  );
}

/**
 * Wrapper to mount heatmap and cleanly re-create if props change
 */
function HeatmapWrapper({
                          points,
                          radius,
                          blur,
                          animate,
                        }: {
  points: [number, number, number][];
  radius: number;
  blur: number;
  animate: boolean;
}) {
  return (
    <HeatmapLayer
      points={points}
      radius={radius}
      blur={blur}
      maxZoom={5}
      animate={animate}
      jitter={0.12}
    />
  );
}

/**
 * Pan animator hook as a component
 */
function PanAnimator({ enabled }: { enabled: boolean }) {
  const map = useMap();
  useMapPanAnimation(enabled);
  return null;
}