import { useEffect, useRef, useState } from "react";
import { MousePointerClick } from "lucide-react";

import { Spinner } from "@/components/common/Spinner";
import { loadYmaps, reverseGeocode } from "@/lib/yandexMaps";
import { cn } from "@/lib/utils";

export interface PickedPoint {
	latitude: number;
	longitude: number;
	address: string | null;
}

interface LocationPickerProps {
	latitude: number | null;
	longitude: number | null;
	onPick: (point: PickedPoint) => void;
	onAvailabilityChange?: (available: boolean) => void;
	className?: string;
}

const MOSCOW: [number, number] = [55.751, 37.618];
const round = (n: number) => Math.round(n * 1e7) / 1e7;

// Карта выбора места: клик или перетаскивание метки ставит точку и подставляет адрес
export function LocationPicker({ latitude, longitude, onPick, onAvailabilityChange, className }: LocationPickerProps) {
	const container = useRef<HTMLDivElement>(null);
	const map = useRef<any>(null);
	const ymapsRef = useRef<any>(null);
	const placemark = useRef<any>(null);
	const lastPicked = useRef<string | null>(null);
	const handlers = useRef({ onPick, onAvailabilityChange });
	handlers.current = { onPick, onAvailabilityChange };
	const [state, setState] = useState<"loading" | "ready" | "failed">("loading");

	const placePoint = (coords: [number, number], center: boolean) => {
		const ymaps = ymapsRef.current;
		if (!ymaps || !map.current) return;
		if (!placemark.current) {
			placemark.current = new ymaps.Placemark(coords, {}, { preset: "islands#yellowDotIcon", draggable: true });
			placemark.current.events.add("dragend", () => {
				const [lat, lon] = placemark.current.geometry.getCoordinates();
				void pick([lat, lon]);
			});
			map.current.geoObjects.add(placemark.current);
		} else {
			placemark.current.geometry.setCoordinates(coords);
		}
		if (center) map.current.setCenter(coords, Math.max(map.current.getZoom(), 15), { duration: 300 });
	};

	const pick = async (coords: [number, number]) => {
		const point = { latitude: round(coords[0]), longitude: round(coords[1]) };
		lastPicked.current = `${point.latitude},${point.longitude}`;
		placePoint(coords, false);
		const address = await reverseGeocode(coords).catch(() => null);
		handlers.current.onPick({ ...point, address });
	};

	useEffect(() => {
		let cancelled = false;
		loadYmaps()
			.then((ymaps) => {
				if (cancelled || !container.current) return;
				ymapsRef.current = ymaps;
				map.current = new ymaps.Map(
					container.current,
					{ center: MOSCOW, zoom: 11, controls: ["zoomControl", "geolocationControl", "fullscreenControl"] },
					{ suppressMapOpenBlock: true },
				);
				// колесо мыши прокручивает страницу, а не масштаб карты
				map.current.behaviors.disable("scrollZoom");
				map.current.events.add("click", (e: any) => void pick(e.get("coords")));
				setState("ready");
				handlers.current.onAvailabilityChange?.(true);
			})
			.catch(() => {
				if (cancelled) return;
				setState("failed");
				handlers.current.onAvailabilityChange?.(false);
			});
		return () => {
			cancelled = true;
			map.current?.destroy();
			map.current = null;
			placemark.current = null;
		};
		// карта создаётся один раз
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	// Точка пришла извне (поиск по адресу или геопозиция) — переносим метку и карту
	useEffect(() => {
		if (state !== "ready" || latitude == null || longitude == null) return;
		const fromMap = lastPicked.current === `${latitude},${longitude}`;
		placePoint([latitude, longitude], !fromMap);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [state, latitude, longitude]);

	if (state === "failed") return null;

	return (
		<div className={cn("relative h-72 overflow-hidden rounded-2xl border border-border bg-secondary", className)}>
			<div ref={container} className="absolute inset-0" />
			{state === "loading" && (
				<div className="absolute inset-0 flex items-center justify-center">
					<Spinner />
				</div>
			)}
			{state === "ready" && latitude == null && (
				<div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
					<span className="inline-flex items-center gap-1.5 rounded-full bg-background/90 px-3 py-1.5 text-xs font-medium shadow-lg">
						<MousePointerClick className="size-3.5 text-primary" />
						Нажмите на карту, чтобы отметить место
					</span>
				</div>
			)}
		</div>
	);
}
