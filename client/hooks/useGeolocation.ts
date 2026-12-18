import { useCallback, useState } from "react";

import type { Coords } from "@/lib/geo";

export type GeoStatus = "idle" | "locating" | "ready" | "denied" | "unavailable";

interface GeoState {
	status: GeoStatus;
	coords: Coords | null;
}

// Геолокация запрашивается только по явному действию пользователя
export function useGeolocation() {
	const [state, setState] = useState<GeoState>({ status: "idle", coords: null });

	const locate = useCallback(
		() =>
			new Promise<GeoState>((resolve) => {
				const finish = (next: GeoState) => {
					setState(next);
					resolve(next);
				};
				if (typeof navigator === "undefined" || !navigator.geolocation) {
					finish({ status: "unavailable", coords: null });
					return;
				}
				setState((prev) => ({ ...prev, status: "locating" }));
				navigator.geolocation.getCurrentPosition(
					(position) =>
						finish({
							status: "ready",
							coords: { lat: position.coords.latitude, lon: position.coords.longitude },
						}),
					(error) =>
						finish({
							status: error.code === error.PERMISSION_DENIED ? "denied" : "unavailable",
							coords: null,
						}),
					{ enableHighAccuracy: false, timeout: 10_000, maximumAge: 5 * 60_000 },
				);
			}),
		[],
	);

	const reset = useCallback(() => setState({ status: "idle", coords: null }), []);

	return { ...state, locate, reset };
}
