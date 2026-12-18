export interface Coords {
	lat: number;
	lon: number;
}

const EARTH_RADIUS_M = 6_371_000;

// Расстояние по поверхности Земли (формула гаверсинусов), в метрах
export function distanceMeters(a: Coords, b: Coords): number {
	const toRad = (deg: number) => (deg * Math.PI) / 180;
	const dLat = toRad(b.lat - a.lat);
	const dLon = toRad(b.lon - a.lon);
	const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
	return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

// «350 м», «2,4 км», «18 км»
export function formatDistance(meters: number): string {
	if (meters < 1000) return `${Math.max(10, Math.round(meters / 10) * 10)} м`;
	if (meters < 10_000) return `${(meters / 1000).toFixed(1).replace(".", ",")} км`;
	return `${Math.round(meters / 1000)} км`;
}
