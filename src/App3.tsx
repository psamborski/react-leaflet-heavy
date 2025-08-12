// src/LeafletApp.tsx
import React, { useEffect, useRef, useState } from "react";
import { MapContainer, TileLayer, GeoJSON } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import Stats from "stats.js";

type GeoJSONFeature = any; // simplify

export default function LeafletApp() {
	const [data, setData] = useState<GeoJSON.FeatureCollection | null>(null);
	const statsRef = useRef<Stats | null>(null);

	useEffect(() => {
		fetch("/heavyData.json")
			.then((res) => res.json())
			.then(setData);
	}, []);

	useEffect(() => {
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
			cancelAnimationFrame(raf);
			if (stats.dom.parentNode) stats.dom.parentNode.removeChild(stats.dom);
		};
	}, []);

	return (
		<div style={{ width: "100vw", height: "100vh" }}>
			<MapContainer
				center={[0, 0]}
				zoom={2}
				style={{ width: "100%", height: "100%" }}
				preferCanvas
			>
				<TileLayer
					attribution='&copy; OpenStreetMap contributors'
					url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
				/>
				{data && (
					<GeoJSON
						data={data}
						style={(feature) => {
							if (feature.geometry.type === "Polygon") {
								return {
									fillColor: "rgba(50, 50, 255, 0.3)",
									color: "blue",
									weight: 1,
									fillOpacity: 0.3,
								};
							}
							if (feature.geometry.type === "LineString") {
								return {
									color: "green",
									weight: 1,
								};
							}
							return undefined;
						}}
						pointToLayer={(feature, latlng) => {
							if (feature.geometry.type === "Point") {
								return L.circleMarker(latlng, {
									radius: 2,
									color: "red",
									fillOpacity: 0.6,
								});
							}
							return undefined;
						}}
					/>
				)}
			</MapContainer>
		</div>
	);
}