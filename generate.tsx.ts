// generateHeavyData.ts (Node.js script)
import * as fs from "fs";

function rand(min: number, max: number) {
	return Math.random() * (max - min) + min;
}
function randLon() {
	return rand(-180, 180);
}
function randLat() {
	return rand(-85, 85);
}

function generatePoints(count = 50000) {
	const features = [];
	for (let i = 0; i < count; i++) {
		features.push({
			type: "Feature",
			geometry: {
				type: "Point",
				coordinates: [randLon(), randLat()],
			},
			properties: { id: i },
		});
	}
	return features;
}

function generateLines(count = 10000, segments = 10) {
	const features = [];
	for (let i = 0; i < count; i++) {
		const coords = [];
		const startLon = randLon();
		const startLat = randLat();
		for (let s = 0; s < segments; s++) {
			coords.push([
				startLon + (Math.random() - 0.5) * 10,
				startLat + (Math.random() - 0.5) * 10,
			]);
		}
		features.push({
			type: "Feature",
			geometry: { type: "LineString", coordinates: coords },
			properties: { id: i },
		});
	}
	return features;
}

function generatePolygons(count = 5000, vertices = 30) {
	const features = [];
	for (let i = 0; i < count; i++) {
		const coords = [];
		const centerLon = randLon();
		const centerLat = randLat();
		for (let v = 0; v < vertices; v++) {
			coords.push([
				centerLon + (Math.random() - 0.5) * 5,
				centerLat + (Math.random() - 0.5) * 5,
			]);
		}
		coords.push(coords[0]); // close ring
		features.push({
			type: "Feature",
			geometry: { type: "Polygon", coordinates: [coords] },
			properties: { id: i },
		});
	}
	return features;
}

const geojson = {
	type: "FeatureCollection",
	features: [
		...generatePoints(),
		...generateLines(),
		...generatePolygons(),
	],
};

fs.writeFileSync("heavyData.json", JSON.stringify(geojson));
console.log("Generated heavyData.json");