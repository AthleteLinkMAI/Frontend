import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Routes, useLocation } from "react-router-dom";
import { X } from "lucide-react";
import { ME_QUERY_KEY } from "@/hooks/useAuth";
import { PLAYER_NAV } from "@/components/layout/nav";
import { createPour, preparePour } from "./pour";
import bottleUrl from "./springboot.png";
import "./pour.css";

const playerPage = (path: string) =>
	PLAYER_NAV.some(item => item.match(path)) || path === "/requests/create" || path.startsWith("/user/");

// Keep location, params and active navigation on the previous page until the canvas is opaque.
export function PourRoutes({ children }: { children: ReactNode }) {
	const next = useLocation();
	const [shown, setShown] = useState(next);
	const current = useRef(next);
	const client = useQueryClient();
	const dialog = useRef<HTMLDialogElement>(null);
	const canvas = useRef<HTMLCanvasElement>(null);
	const photo = useRef<HTMLImageElement | null>(null);
	const skip = useRef<() => void>();

	useLayoutEffect(() => {
		const previous = current.current;
		const commit = () => {
			current.current = next;
			setShown(next);
		};
		const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
		if (motion.matches || !playerPage(next.pathname)) return commit();
		if (!photo.current) {
			photo.current = new Image();
			photo.current.src = bottleUrl;
			window.requestIdleCallback?.(preparePour);
		}
		if (previous.pathname === next.pathname || !playerPage(previous.pathname) ||
			!client.getQueryData(ME_QUERY_KEY) || document.hidden) return commit();

		const layer = dialog.current;
		const image = photo.current;
		const surface = canvas.current;
		const ctx = surface.getContext("2d");
		if (!ctx || !layer.showModal) return commit();

		let frame = 0;
		let disposed = false;
		let fallback: number;
		const stop = () => {
			disposed = true;
			cancelAnimationFrame(frame);
			clearTimeout(fallback);
			layer.close();
			surface.width = 0;
			skip.current = undefined;
			motion.removeEventListener("change", finish);
			document.removeEventListener("visibilitychange", finish);
			window.removeEventListener("auth:logout", finish);
		};
		function finish() {
			if (disposed) return;
			commit();
			stop();
		}
		skip.current = finish;
		motion.addEventListener("change", finish);
		document.addEventListener("visibilitychange", finish);
		window.addEventListener("auth:logout", finish);
		fallback = window.setTimeout(finish, 8000);
		layer.showModal();

		image.decode().then(() => {
			if (disposed) return;
			const draw = createPour(ctx, image);
			const start = performance.now();
			let coveredAt: number | undefined;
			const tick = (now: number) => {
				// Count the two-second hold from the first fully covered frame, even on slow devices.
				const elapsed = Math.max(0, now - start);
				const time = coveredAt === undefined
					? Math.min(draw.cover, elapsed)
					: draw.cover + now - coveredAt;
				if (time >= draw.end) return finish();
				draw.paint(time);
				if (coveredAt === undefined && time >= draw.cover) {
					coveredAt = now;
					commit();
				}
				frame = requestAnimationFrame(tick);
			};
			frame = requestAnimationFrame(tick);
		}).catch(finish);
		return stop;
	}, [next, client]);

	return <>
		<Routes location={shown}>{children}</Routes>
		<dialog ref={dialog} className="pour-transition" aria-label="Переход между страницами"
			onCancel={event => { event.preventDefault(); skip.current?.(); }}>
			<canvas ref={canvas} aria-hidden="true" />
			<button type="button" aria-label="Пропустить анимацию" title="Пропустить (Esc)"
				onClick={() => skip.current?.()}>
				<X size={18} />
			</button>
		</dialog>
	</>;
}
