// src/OlApp.tsx
import React, { useEffect, useRef, useState } from "react";
import "ol/ol.css";
import Map from "ol/Map";
import View from "ol/View";
import { Tile as TileLayer, Vector as VectorLayer } from "ol/layer";
import { OSM } from "ol/source";
import VectorSource from "ol/source/Vector";
import GeoJSON from "ol/format/GeoJSON";
import { Style, Stroke, Fill, Circle as CircleStyle } from "ol/style";
import { fromLonLat } from "ol/proj";
import Stats from "stats.js";

export default function OlApp() {
	const mapRef = useRef<HTMLDivElement>(null);
	const [features, setFeatures] = useState<any>(null);
	const statsRef = useRef<Stats | null>(null);
	const mapInstanceRef = useRef<Map | null>(null);

	useEffect(() => {
		fetch("/heavyData.json")
			.then((res) => res.json())
			.then((geojson) => {
				const format = new GeoJSON();
				const feats = format.readFeatures(geojson, {
					featureProjection: "EPSG:3857",
				});
				setFeatures(feats);
			});
	}, []);

	useEffect(() => {
		if (!features || !mapRef.current) return;

		const pointStyle = new Style({
			image: new CircleStyle({
				radius: 2,
				fill: new Fill({ color: "rgba(255, 50, 50, 0.6)" }),
				stroke: new Stroke({ color: "#f00", width: 0.5 }),
			}),
		});

		const lineStyle = new Style({
			stroke: new Stroke({ color: "green", width: 1 }),
		});

		const polygonStyle = new Style({
			fill: new Fill({ color: "rgba(50, 50, 255, 0.3)" }),
			stroke: new Stroke({ color: "blue", width: 1 }),
		});

		const vectorSource = new VectorSource({
			features,
		});

		const vectorLayer = new VectorLayer({
			source: vectorSource,
			style: (feature) => {
				const geomType = feature.getGeometry().getType();
				if (geomType === "Point") return pointStyle;
				if (geomType === "LineString") return lineStyle;
				if (geomType === "Polygon") return polygonStyle;
				return undefined;
			},
		});

		const map = new Map({
			target: mapRef.current,
			layers: [
				new TileLayer({
					source: new OSM(),
				}),
				vectorLayer,
			],
			view: new View({
				center: fromLonLat([0, 0]),
				zoom: 2,
			}),
		});

		mapInstanceRef.current = map;

		// Setup stats.js FPS overlay
		const stats = new Stats();
		stats.showPanel(0);
		stats.dom.style.position = "fixed";
		stats.dom.style.left = "0px";
		stats.dom.style.top = "0px";
		stats.dom.style.zIndex = "10000";
		document.body.appendChild(stats.dom);
		statsRef.current = stats;

		let raf: number;
		const loop = () => {
			stats.begin();
			stats.end();
			raf = requestAnimationFrame(loop);
		};
		raf = requestAnimationFrame(loop);

		return () => {
			map.setTarget(undefined);
			cancelAnimationFrame(raf);
			if (stats.dom.parentNode) stats.dom.parentNode.removeChild(stats.dom);
		};
	}, [features]);

	return <div ref={mapRef} style={{ width: "100vw", height: "100vh" }} />;
}