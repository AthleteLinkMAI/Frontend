import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AlertTriangle, LocateFixed, Plus, RotateCcw, Search, SearchX, Sparkles, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Callout } from "@/components/common/Callout";
import { EmptyState } from "@/components/common/EmptyState";
import { PageHeader } from "@/components/common/PageHeader";
import { Chip, Segmented } from "@/components/common/Segmented";
import { RequestGrid, RequestTile, RequestTileSkeleton } from "@/components/request/RequestTile";
import { useActiveRequests, type RequestItem } from "@/hooks/useActiveRequests";
import { useGeolocation, type GeoStatus } from "@/hooks/useGeolocation";
import { useSports } from "@/hooks/useSports";
import { errorMessage } from "@/lib/errors";
import { formatDay, formatWeekday, plural } from "@/lib/format";
import { distanceMeters } from "@/lib/geo";
import { sportEmoji } from "@/lib/sports";
import { cn } from "@/lib/utils";

type DateKey = "all" | "today" | "tomorrow" | "weekend" | "week" | "next-week";

const DATE_OPTIONS: { key: DateKey; label: string }[] = [
	{ key: "all", label: "Любая дата" },
	{ key: "today", label: "Сегодня" },
	{ key: "tomorrow", label: "Завтра" },
	{ key: "weekend", label: "Выходные" },
	{ key: "week", label: "Эта неделя" },
	{ key: "next-week", label: "Следующая неделя" },
];

const RADII_KM = [1, 3, 5, 10, 25, 50];
const DEFAULT_RADIUS_KM = 10;

const isDateKey = (value: string | null): value is DateKey => DATE_OPTIONS.some((o) => o.key === value);

function dateRange(key: DateKey): { startDate: string | null; endDate: string | null } {
	const now = new Date();
	const day = (offset: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
	const endOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
	const range = (from: Date, to: Date) => ({ startDate: from.toISOString(), endDate: endOf(to).toISOString() });
	const weekday = (now.getDay() + 6) % 7; // 0 — понедельник

	switch (key) {
		case "today":
			return range(day(0), day(0));
		case "tomorrow":
			return range(day(1), day(1));
		case "weekend": {
			const saturday = weekday === 6 ? -1 : 5 - weekday;
			return range(day(saturday), day(saturday + 1));
		}
		case "week":
			return range(day(0), day(6 - weekday));
		case "next-week":
			return range(day(7 - weekday), day(13 - weekday));
		default:
			return { startDate: null, endDate: null };
	}
}

const geoError = (status: GeoStatus) =>
	status === "denied"
		? "Разрешите доступ к геопозиции в настройках браузера, чтобы искать игры рядом."
		: "Не удалось определить местоположение. Попробуйте ещё раз.";

const dayKey = (iso: string) => {
	const d = new Date(iso);
	return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
};

interface FeedEntry {
	request: RequestItem;
	distance: number | null;
}

export default function AllRequests() {
	const [params, setParams] = useSearchParams();
	const sport = params.get("sport") ?? "";
	const when: DateKey = isDateKey(params.get("when")) ? (params.get("when") as DateKey) : "all";
	const near = params.get("near") === "1";
	const radiusParam = Number(params.get("r"));
	const radiusKm = RADII_KM.includes(radiusParam) ? radiusParam : DEFAULT_RADIUS_KM;
	const sortByDate = params.get("sort") === "date";
	const urlQuery = params.get("q") ?? "";

	const [search, setSearch] = useState(urlQuery);

	const update = useCallback(
		(patch: Record<string, string | null>) => {
			setParams(
				(prev) => {
					const next = new URLSearchParams(prev);
					for (const [key, value] of Object.entries(patch)) {
						if (value == null || value === "") next.delete(key);
						else next.set(key, value);
					}
					return next;
				},
				{ replace: true },
			);
		},
		[setParams],
	);

	// Поиск пишем в адрес с задержкой, чтобы не дёргать историю на каждый символ
	useEffect(() => {
		const timer = window.setTimeout(() => {
			if (search.trim() !== urlQuery) update({ q: search.trim() || null });
		}, 250);
		return () => window.clearTimeout(timer);
	}, [search, urlQuery, update]);

	const geo = useGeolocation();
	const autoLocate = useRef(false);

	// «Рядом со мной» пришло из адреса (например, по кнопке «Назад») — определяем позицию один раз
	useEffect(() => {
		if (!near || geo.status !== "idle" || autoLocate.current) return;
		autoLocate.current = true;
		void geo.locate().then(({ coords, status }) => {
			if (!coords) {
				toast.error(geoError(status));
				update({ near: null, r: null, sort: null });
			}
		});
	}, [near, geo.status, geo.locate, update]);

	const toggleNear = async () => {
		if (near) {
			update({ near: null, r: null, sort: null });
			return;
		}
		const result = geo.coords ? { coords: geo.coords, status: "ready" as GeoStatus } : await geo.locate();
		if (result.coords) update({ near: "1" });
		else toast.error(geoError(result.status));
	};

	const { data: sports = [] } = useSports();
	const range = useMemo(() => dateRange(when), [when]);
	const coords = near ? geo.coords : null;

	const feed = useActiveRequests(
		{
			sportId: sport || null,
			startDate: range.startDate,
			endDate: range.endDate,
			near: coords,
			radiusMeters: near ? radiusKm * 1000 : undefined,
		},
		!near || !!coords,
	);

	const entries = useMemo<FeedEntry[]>(() => {
		const q = urlQuery.toLowerCase();
		const list = (feed.data ?? [])
			.filter((r) => !q || r.title.toLowerCase().includes(q) || r.addressText?.toLowerCase().includes(q))
			.map((request) => ({
				request,
				distance: coords ? distanceMeters(coords, { lat: request.latitude, lon: request.longitude }) : null,
			}));
		if (coords && !sortByDate) list.sort((a, b) => (a.distance ?? 0) - (b.distance ?? 0));
		else list.sort((a, b) => new Date(a.request.eventDate).getTime() - new Date(b.request.eventDate).getTime());
		return list;
	}, [feed.data, urlQuery, coords, sortByDate]);

	const groups = useMemo(() => {
		if (coords && !sortByDate) return null;
		const byDay = new Map<string, FeedEntry[]>();
		for (const entry of entries) {
			const key = dayKey(entry.request.eventDate);
			byDay.set(key, [...(byDay.get(key) ?? []), entry]);
		}
		return [...byDay.entries()].map(([key, items]) => ({ key, date: items[0].request.eventDate, items }));
	}, [entries, coords, sortByDate]);

	const activeFilters = [sport, when !== "all", near, urlQuery].filter(Boolean).length;

	const resetFilters = () => {
		setSearch("");
		setParams(new URLSearchParams(), { replace: true });
	};

	const waiting = feed.isPending || (near && !coords);

	let emptyDescription: ReactNode = "Пока никто не открыл набор. Создайте свою игру — её увидят все игроки.";
	if (urlQuery) emptyDescription = `По запросу «${urlQuery}» ничего не нашлось. Проверьте написание или сбросьте фильтры.`;
	else if (near) emptyDescription = `В радиусе ${radiusKm} км нет открытых игр. Увеличьте радиус или посмотрите игры по всему городу.`;
	else if (activeFilters > 0) emptyDescription = "Под эти фильтры игр нет. Измените их — или создайте игру сами.";

	return (
		<div className="animate-fade-in-up">
			<PageHeader
				eyebrow="Лента игр"
				title="Найдите игру"
				description="Игры с открытым набором. Выберите вид спорта и время — или ищите рядом с собой."
				hideActionsOnMobile
				actions={
					<Button asChild size="lg">
						<Link to="/requests/create">
							<Plus />
							Создать игру
						</Link>
					</Button>
				}
			/>

			<section aria-label="Фильтры" className="surface mb-6 space-y-4 p-3 sm:p-4">
				<div className="flex flex-col gap-2 sm:flex-row">
					<div className="relative flex-1">
						<Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
						<Input
							type="search"
							value={search}
							onChange={(e) => setSearch(e.target.value)}
							placeholder="Название или адрес"
							aria-label="Поиск по названию или адресу"
							className="pl-10 pr-10 [&::-webkit-search-cancel-button]:hidden"
						/>
						{search && (
							<button
								type="button"
								onClick={() => setSearch("")}
								aria-label="Очистить поиск"
								className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
							>
								<X className="size-4" />
							</button>
						)}
					</div>
					<div className="flex gap-2">
						<Button
							type="button"
							variant={near ? "default" : "secondary"}
							className="h-11 flex-1 sm:flex-none"
							onClick={toggleNear}
							loading={geo.status === "locating"}
							aria-pressed={near}
						>
							<LocateFixed />
							Рядом со мной
						</Button>
						{near && (
							<Select value={String(radiusKm)} onValueChange={(value) => update({ r: value })}>
								<SelectTrigger className="w-[124px]" aria-label="Радиус поиска">
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									{RADII_KM.map((km) => (
										<SelectItem key={km} value={String(km)}>
											до {km} км
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						)}
					</div>
				</div>

				<FilterRow label="Спорт">
					<Chip active={!sport} onClick={() => update({ sport: null })}>
						Все
					</Chip>
					{sports.map((s) => (
						<Chip key={s.id} active={sport === s.id} onClick={() => update({ sport: sport === s.id ? null : s.id })}>
							<span aria-hidden>{sportEmoji(s.name)}</span>
							{s.name}
						</Chip>
					))}
				</FilterRow>

				<FilterRow label="Когда">
					{DATE_OPTIONS.map((option) => (
						<Chip
							key={option.key}
							active={when === option.key}
							onClick={() => update({ when: option.key === "all" ? null : option.key })}
						>
							{option.label}
						</Chip>
					))}
				</FilterRow>
			</section>

			<div className="mb-4 flex min-h-9 flex-wrap items-center justify-between gap-3">
				<p className="text-sm text-muted-foreground" aria-live="polite">
					{waiting ? (
						"Ищем игры…"
					) : (
						<>
							{plural(entries.length, ["Найдена", "Найдено", "Найдено"])}{" "}
							<span className="font-semibold text-foreground">{entries.length}</span>{" "}
							{plural(entries.length, ["игра", "игры", "игр"])}
							{near && ` в радиусе ${radiusKm} км`}
						</>
					)}
				</p>
				<div className="flex items-center gap-2">
					{near && (
						<Segmented
							size="sm"
							label="Сортировка"
							value={sortByDate ? "date" : "distance"}
							onChange={(value) => update({ sort: value === "date" ? "date" : null })}
							options={[
								{ value: "distance", label: "Ближе" },
								{ value: "date", label: "Раньше" },
							]}
						/>
					)}
					{activeFilters > 0 && (
						<Button variant="ghost" size="sm" onClick={resetFilters}>
							<RotateCcw />
							Сбросить
						</Button>
					)}
				</div>
			</div>

			{feed.isError && !feed.data ? (
				<Callout variant="destructive" icon={<AlertTriangle />} title="Не удалось загрузить игры">
					<p>{errorMessage(feed.error)}</p>
					<Button variant="link" size="sm" className="mt-1" onClick={() => feed.refetch()}>
						Повторить
					</Button>
				</Callout>
			) : waiting ? (
				<RequestGrid>
					{Array.from({ length: 6 }, (_, i) => (
						<RequestTileSkeleton key={i} />
					))}
				</RequestGrid>
			) : entries.length === 0 ? (
				<div className="surface">
					<EmptyState
						icon={<SearchX />}
						title="Ничего не нашлось"
						description={emptyDescription}
						action={
							<>
								{activeFilters > 0 && (
									<Button variant="secondary" onClick={resetFilters}>
										<RotateCcw />
										Сбросить фильтры
									</Button>
								)}
								<Button asChild>
									<Link to="/requests/create">
										<Plus />
										Создать игру
									</Link>
								</Button>
							</>
						}
					/>
				</div>
			) : (
				<div className={cn("transition-opacity duration-300", feed.isPlaceholderData && "opacity-60")}>
					{groups ? (
						<div className="space-y-8">
							{groups.map((group) => (
								<section key={group.key} aria-label={formatDay(group.date)}>
									<h2 className="mb-3 flex items-baseline gap-2">
										<span className="font-display text-base font-semibold">{formatDay(group.date)}</span>
										<span className="text-sm text-muted-foreground">{formatWeekday(group.date)}</span>
										<span className="ml-auto text-xs text-muted-foreground">
											{group.items.length} {plural(group.items.length, ["игра", "игры", "игр"])}
										</span>
									</h2>
									<RequestGrid>
										{group.items.map((entry, i) => (
											<RequestTile
												key={entry.request.id}
												request={entry.request}
												distance={entry.distance}
												index={i}
											/>
										))}
									</RequestGrid>
								</section>
							))}
						</div>
					) : (
						<RequestGrid>
							{entries.map((entry, i) => (
								<RequestTile key={entry.request.id} request={entry.request} distance={entry.distance} index={i} />
							))}
						</RequestGrid>
					)}

					<div className="mt-10 flex flex-col items-center gap-3 rounded-2xl border border-dashed border-primary/25 bg-primary/[0.04] p-6 text-center sm:flex-row sm:text-left">
						<span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
							<Sparkles className="size-5" />
						</span>
						<div className="flex-1">
							<p className="font-semibold">Не нашли подходящую игру?</p>
							<p className="text-sm text-muted-foreground">Создайте свою — она сразу появится в ленте у игроков.</p>
						</div>
						<Button asChild variant="outline">
							<Link to="/requests/create">
								<Plus />
								Создать игру
							</Link>
						</Button>
					</div>
				</div>
			)}
		</div>
	);
}

function FilterRow({ label, children }: { label: string; children: ReactNode }) {
	return (
		<div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:gap-3">
			<span className="shrink-0 text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground sm:w-16 sm:pt-2.5">
				{label}
			</span>
			<div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1 scrollbar-none sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
				{children}
			</div>
		</div>
	);
}
