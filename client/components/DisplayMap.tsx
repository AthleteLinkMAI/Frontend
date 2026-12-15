import { useEffect, useRef, useState } from "react";
import { MapPinOff } from "lucide-react";

import { loadYmaps } from "@/lib/yandexMaps";
import { cn } from "@/lib/utils";

interface DisplayMapProps {
	latitude: number;
	longitude: number;
	address: string;
	className?: string;
}

export const yandexMapsUrl = (latitude: number, longitude: number) =>
	`https://yandex.ru/maps/?pt=${longitude},${latitude}&z=16&l=map`;

export default function DisplayMap({ latitude, longitude, address, className }: DisplayMapProps) {
	const container = useRef<HTMLDivElement>(null);
	const [failed, setFailed] = useState(false);

	useEffect(() => {
		let cancelled = false;
		let map: any = null;

		loadYmaps()
			.then((ymaps) => {
				if (cancelled || !container.current) return;
				map = new ymaps.Map(
					container.current,
					{ center: [latitude, longitude], zoom: 16, controls: ["zoomControl", "fullscreenControl"] },
					{ suppressMapOpenBlock: true },
				);
				// колесо мыши прокручивает страницу, а не масштаб карты
				map.behaviors.disable("scrollZoom");
				map.geoObjects.add(
					new ymaps.Placemark(
						[latitude, longitude],
						{ hintContent: address, balloonContentBody: address },
						{ preset: "islands#yellowDotIcon" },
					),
				);
			})
			.catch(() => {
				if (!cancelled) setFailed(true);
			});

		return () => {
			cancelled = true;
			map?.destroy();
		};
	}, [latitude, longitude, address]);

	if (failed) {
		return (
			<div
				className={cn(
					"bg-grid flex h-56 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border text-sm text-muted-foreground",
					className,
				)}
			>
				<MapPinOff className="size-6" />
				Карта сейчас недоступна
			</div>
		);
	}

	return <div ref={container} className={cn("h-72 w-full overflow-hidden rounded-2xl bg-secondary", className)} />;
}
