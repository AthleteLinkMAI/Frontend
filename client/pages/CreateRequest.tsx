import { useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Check, CircleDashed, LocateFixed, MapPinOff, Rocket, Search } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Callout } from "@/components/common/Callout";
import { Field } from "@/components/common/Field";
import { PageHeader } from "@/components/common/PageHeader";
import { Chip } from "@/components/common/Segmented";
import { Stepper } from "@/components/common/Stepper";
import { LocationPicker, type PickedPoint } from "@/components/map/LocationPicker";
import { RequestTile } from "@/components/request/RequestTile";
import { useGeolocation } from "@/hooks/useGeolocation";
import { useSports, type Sport } from "@/hooks/useSports";
import { api } from "@/lib/apiClient";
import { errorMessage } from "@/lib/errors";
import { plural } from "@/lib/format";
import { sportEmoji } from "@/lib/sports";
import { geocodeAddress, reverseGeocode } from "@/lib/yandexMaps";
import { cn } from "@/lib/utils";

const TITLE_MAX = 100;
const DESCRIPTION_MAX = 500;
const ROUNDS_MAX = 10;
const QUICK_TIMES = ["10:00", "12:00", "18:00", "19:00", "20:00"];

interface Draft {
	sportId: string;
	title: string;
	description: string;
	maxPlayers: number;
	rounds: number;
	date: string;
	time: string;
	address: string;
	latitude: number | null;
	longitude: number | null;
}

type FieldKey = "sport" | "title" | "description" | "players" | "rounds" | "when" | "address" | "point";
type Errors = Partial<Record<FieldKey, string>>;

const FIELD_ORDER: FieldKey[] = ["sport", "title", "description", "players", "rounds", "when", "address", "point"];
const FIELD_SECTION: Record<FieldKey, string> = {
	sport: "step-game",
	title: "step-game",
	description: "step-game",
	players: "step-format",
	rounds: "step-format",
	when: "step-when",
	address: "step-place",
	point: "step-place",
};

const EMPTY: Draft = {
	sportId: "",
	title: "",
	description: "",
	maxPlayers: 0,
	rounds: 1,
	date: "",
	time: "",
	address: "",
	latitude: null,
	longitude: null,
};

const pad = (n: number) => String(n).padStart(2, "0");
const toDateValue = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const shortDay = new Intl.DateTimeFormat("ru-RU", { weekday: "short", day: "numeric", month: "short" });

function quickDates() {
	const now = new Date();
	const day = (offset: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
	const weekday = (now.getDay() + 6) % 7;
	const nearest = (target: number) => {
		const offset = (target - weekday + 7) % 7;
		return offset < 2 ? offset + 7 : offset;
	};
	const dates = [
		{ label: "Сегодня", date: day(0) },
		{ label: "Завтра", date: day(1) },
		...[nearest(5), nearest(6)].sort((a, b) => a - b).map((offset) => ({ label: shortDay.format(day(offset)), date: day(offset) })),
	];
	return dates.map((d) => ({ label: d.label, value: toDateValue(d.date) }));
}

const eventDate = (d: Draft) => {
	if (!d.date || !d.time) return null;
	const value = new Date(`${d.date}T${d.time}:00`);
	return Number.isNaN(value.getTime()) ? null : value;
};

function validate(d: Draft, sport: Sport | undefined): Errors {
	const errors: Errors = {};
	if (!sport) errors.sport = "Выберите вид спорта";
	if (!d.title.trim()) errors.title = "Придумайте название — по нему игру найдут в ленте";
	else if (d.title.trim().length > TITLE_MAX) errors.title = `Не длиннее ${TITLE_MAX} символов`;
	if (d.description.length > DESCRIPTION_MAX) errors.description = `Не длиннее ${DESCRIPTION_MAX} символов`;
	if (sport && (d.maxPlayers < sport.minPlayers || d.maxPlayers > sport.maxPlayers)) {
		errors.players = `От ${sport.minPlayers} до ${sport.maxPlayers} игроков`;
	}
	if (d.rounds < 1 || d.rounds > ROUNDS_MAX) errors.rounds = `От 1 до ${ROUNDS_MAX} раундов`;
	const when = eventDate(d);
	if (!when) errors.when = "Укажите дату и время начала";
	else if (when.getTime() <= Date.now() + 60_000) errors.when = "Это время уже прошло — выберите будущее";
	if (!d.address.trim()) errors.address = "Укажите адрес, чтобы игроки нашли площадку";
	if (d.latitude == null || d.longitude == null) errors.point = "Отметьте место на карте или по геопозиции";
	return errors;
}

export default function CreateRequest() {
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const { data: sports, isPending: sportsLoading, isError: sportsError, refetch: refetchSports } = useSports();
	const [draft, setDraft] = useState<Draft>(EMPTY);
	const [submitted, setSubmitted] = useState(false);
	const [saving, setSaving] = useState(false);
	const [mapAvailable, setMapAvailable] = useState<boolean | null>(null);
	const [searching, setSearching] = useState(false);
	const autoAddress = useRef(true);
	const geo = useGeolocation();

	const set = (patch: Partial<Draft>) => setDraft((prev) => ({ ...prev, ...patch }));

	const playable = useMemo(() => (sports ?? []).filter((s) => s.isPlayable !== false), [sports]);
	const sport = playable.find((s) => s.id === draft.sportId);
	const when = eventDate(draft);
	const errors = useMemo(() => validate(draft, sport), [draft, sport]);
	const shown = (key: FieldKey) => (submitted ? errors[key] : undefined);
	const dates = useMemo(quickDates, []);

	const steps = [
		{ id: "step-game", label: "Вид спорта и название", done: !errors.sport && !errors.title && !errors.description },
		{ id: "step-format", label: "Состав и раунды", done: !!sport && !errors.players && !errors.rounds },
		{ id: "step-when", label: "Дата и время", done: !errors.when },
		{ id: "step-place", label: "Место", done: !errors.address && !errors.point },
	];
	const doneCount = steps.filter((s) => s.done).length;

	const selectSport = (next: Sport) => {
		const clamp = (n: number) => Math.min(next.maxPlayers, Math.max(next.minPlayers, n));
		set({ sportId: next.id, maxPlayers: draft.maxPlayers ? clamp(draft.maxPlayers) : next.minPlayers });
	};

	const applyPoint = (point: PickedPoint) => {
		set({
			latitude: point.latitude,
			longitude: point.longitude,
			...(point.address && (autoAddress.current || !draft.address.trim()) ? { address: point.address } : {}),
		});
		if (point.address) autoAddress.current = true;
	};

	const findAddress = async () => {
		const query = draft.address.trim();
		if (!query) return;
		setSearching(true);
		try {
			const found = await geocodeAddress(query);
			if (found) set({ latitude: found.latitude, longitude: found.longitude });
			else toast.error("Адрес не найден", { description: "Уточните адрес или отметьте точку на карте." });
		} catch {
			toast.error("Поиск по адресу сейчас недоступен");
		} finally {
			setSearching(false);
		}
	};

	const useMyLocation = async () => {
		const { coords, status } = await geo.locate();
		if (!coords) {
			toast.error(
				status === "denied"
					? "Разрешите доступ к геопозиции в настройках браузера"
					: "Не удалось определить местоположение",
			);
			return;
		}
		const latitude = Math.round(coords.lat * 1e7) / 1e7;
		const longitude = Math.round(coords.lon * 1e7) / 1e7;
		const address = mapAvailable ? await reverseGeocode([latitude, longitude]).catch(() => null) : null;
		applyPoint({ latitude, longitude, address });
	};

	const submit = async (e: FormEvent) => {
		e.preventDefault();
		setSubmitted(true);
		const first = FIELD_ORDER.find((key) => errors[key]);
		if (first) {
			document.getElementById(FIELD_SECTION[first])?.scrollIntoView({ behavior: "smooth", block: "start" });
			toast.error("Заполните форму до конца", { description: errors[first] });
			return;
		}
		if (!sport || !when) return;

		setSaving(true);
		try {
			const created = await api.post<{ requestId?: string; id?: string }>("requests", {
				title: draft.title.trim(),
				description: draft.description.trim() || null,
				sportId: sport.id,
				maxPlayers: draft.maxPlayers,
				eventDate: when.toISOString(),
				numberOfRounds: draft.rounds,
				addressText: draft.address.trim(),
				latitude: draft.latitude,
				longitude: draft.longitude,
			});
			await Promise.all([
				queryClient.invalidateQueries({ queryKey: ["requests"] }),
				queryClient.invalidateQueries({ queryKey: ["user-requests"] }),
			]);
			toast.success("Игра создана", { description: "Она уже в ленте — осталось дождаться игроков." });
			const id = created?.requestId ?? created?.id;
			navigate(id ? `/requests/${id}` : "/my-requests", { replace: true });
		} catch (err) {
			toast.error("Не удалось создать игру", { description: errorMessage(err) });
		} finally {
			setSaving(false);
		}
	};

	const fixedSize = sport && sport.minPlayers === sport.maxPlayers;

	return (
		<div className="animate-fade-in-up">
			<PageHeader
				back={{ to: "/requests", label: "К ленте игр" }}
				eyebrow="Новая игра"
				title="Соберите игру"
				description="Четыре шага — и игра появится в ленте. Игроки подадут заявки, а вы решите, кого принять."
			/>

			<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_360px]">
				<form id="create-game" noValidate onSubmit={submit} className="min-w-0 space-y-4">
					<Section id="step-game" step={1} title="Игра" description="Выберите вид спорта и придумайте понятное название." done={steps[0].done}>
						<div>
							<p className="mb-2 text-sm font-medium text-foreground/90">Вид спорта</p>
							{sportsLoading ? (
								<div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
									{Array.from({ length: 6 }, (_, i) => (
										<Skeleton key={i} className="h-[62px]" />
									))}
								</div>
							) : sportsError ? (
								<Callout variant="destructive" title="Не удалось загрузить виды спорта">
									<Button type="button" variant="link" size="sm" onClick={() => refetchSports()}>
										Повторить
									</Button>
								</Callout>
							) : (
								<div role="radiogroup" aria-label="Вид спорта" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
									{playable.map((s) => {
										const active = s.id === draft.sportId;
										return (
											<button
												key={s.id}
												type="button"
												role="radio"
												aria-checked={active}
												onClick={() => selectSport(s)}
												className={cn(
													"flex items-center gap-3 rounded-xl border p-3 text-left transition-all duration-200 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
													active
														? "border-primary/70 bg-primary/10 shadow-[0_0_0_1px_hsl(var(--primary)/0.35)]"
														: "border-border bg-secondary/40 hover:border-foreground/25 hover:bg-secondary",
												)}
											>
												<span className="text-2xl leading-none" aria-hidden>
													{sportEmoji(s.name)}
												</span>
												<span className="min-w-0 flex-1">
													<span className="block truncate text-sm font-semibold">{s.name}</span>
													<span className="block text-xs text-muted-foreground">
														{s.minPlayers === s.maxPlayers
															? `${s.minPlayers} ${plural(s.minPlayers, ["игрок", "игрока", "игроков"])}`
															: `${s.minPlayers}–${s.maxPlayers} ${plural(s.maxPlayers, ["игрок", "игрока", "игроков"])}`}
													</span>
												</span>
												{active && <Check className="size-4 shrink-0 text-primary" />}
											</button>
										);
									})}
								</div>
							)}
							{shown("sport") && <p role="alert" className="mt-2 text-xs font-medium text-destructive">{shown("sport")}</p>}
						</div>

						<Field
							label="Название"
							htmlFor="game-title"
							error={shown("title")}
							counter={{ value: draft.title.trim().length, max: TITLE_MAX }}
							hint="Коротко и по делу: формат, уровень, особенности."
						>
							<Input
								id="game-title"
								value={draft.title}
								maxLength={TITLE_MAX + 20}
								aria-invalid={!!shown("title")}
								onChange={(e) => set({ title: e.target.value })}
								placeholder={sport ? `Например: ${sport.name} после работы` : "Например: Дворовый футбол 5×5"}
							/>
						</Field>

						<Field
							label="Описание"
							htmlFor="game-description"
							optional
							error={shown("description")}
							counter={{ value: draft.description.length, max: DESCRIPTION_MAX }}
							hint="Правила, уровень игры, что взять с собой."
						>
							<Textarea
								id="game-description"
								rows={4}
								value={draft.description}
								aria-invalid={!!shown("description")}
								onChange={(e) => set({ description: e.target.value })}
								placeholder="Играем на искусственном газоне, нужна сменная обувь. Уровень — любительский."
							/>
						</Field>
					</Section>

					<Section id="step-format" step={2} title="Состав и формат" description="Сколько игроков нужно и сколько раундов сыграете." done={steps[1].done}>
						<div className="grid gap-5 sm:grid-cols-2">
							<Field
								label="Игроков в игре"
								htmlFor="game-players"
								error={shown("players")}
								hint={
									!sport
										? "Сначала выберите вид спорта"
										: fixedSize
											? "У этого вида спорта фиксированный состав"
											: `Начать можно, когда наберётся ${sport.minPlayers}`
								}
							>
								<Stepper
									id="game-players"
									label="Игроков в игре"
									value={draft.maxPlayers || sport?.minPlayers || 0}
									min={sport?.minPlayers ?? 0}
									max={sport?.maxPlayers ?? 0}
									disabled={!sport || fixedSize}
									invalid={!!shown("players")}
									onChange={(maxPlayers) => set({ maxPlayers })}
								/>
							</Field>
							<Field
								label="Раундов"
								htmlFor="game-rounds"
								error={shown("rounds")}
								hint="Результат записывается после каждого раунда"
							>
								<Stepper
									id="game-rounds"
									label="Раундов"
									value={draft.rounds}
									min={1}
									max={ROUNDS_MAX}
									invalid={!!shown("rounds")}
									onChange={(rounds) => set({ rounds })}
								/>
							</Field>
						</div>
					</Section>

					<Section id="step-when" step={3} title="Дата и время" description="Когда начинается игра." done={steps[2].done}>
						<div className="space-y-3">
							<div className="flex flex-wrap gap-2">
								{dates.map((d) => (
									<Chip key={d.value} active={draft.date === d.value} onClick={() => set({ date: d.value })}>
										{d.label}
									</Chip>
								))}
							</div>
							<div className="grid gap-3 sm:grid-cols-2">
								<Field label="Дата" htmlFor="game-date">
									<Input
										id="game-date"
										type="date"
										value={draft.date}
										min={toDateValue(new Date())}
										aria-invalid={!!shown("when") && !draft.date}
										onChange={(e) => set({ date: e.target.value })}
									/>
								</Field>
								<Field label="Начало" htmlFor="game-time">
									<Input
										id="game-time"
										type="time"
										step={300}
										value={draft.time}
										aria-invalid={!!shown("when") && !!draft.date}
										onChange={(e) => set({ time: e.target.value })}
									/>
								</Field>
							</div>
							<div className="flex flex-wrap gap-2">
								{QUICK_TIMES.map((t) => (
									<Chip key={t} active={draft.time === t} onClick={() => set({ time: t })} className="h-8 px-3 text-[13px]">
										{t}
									</Chip>
								))}
							</div>
							{shown("when") && <p role="alert" className="text-xs font-medium text-destructive">{shown("when")}</p>}
						</div>
					</Section>

					<Section id="step-place" step={4} title="Место" description="Где собираетесь — адрес увидят все игроки." done={steps[3].done}>
						<Field label="Адрес" htmlFor="game-address" error={shown("address")}>
							<div className="flex gap-2">
								<Input
									id="game-address"
									value={draft.address}
									aria-invalid={!!shown("address")}
									onChange={(e) => {
										autoAddress.current = false;
										set({ address: e.target.value });
									}}
									onKeyDown={(e) => {
										if (e.key === "Enter") {
											e.preventDefault();
											if (mapAvailable) void findAddress();
										}
									}}
									placeholder="Город, улица, дом или название площадки"
								/>
								{mapAvailable && (
									<Button
										type="button"
										variant="secondary"
										className="h-11 shrink-0"
										onClick={findAddress}
										loading={searching}
										disabled={!draft.address.trim()}
									>
										<Search />
										<span className="hidden sm:inline">Найти</span>
									</Button>
								)}
							</div>
						</Field>

						{mapAvailable === false && (
							<Callout variant="muted" icon={<MapPinOff />} title="Карта сейчас недоступна">
								Укажите адрес текстом и отметьте точку по геопозиции — например, находясь на площадке.
							</Callout>
						)}

						<LocationPicker
							latitude={draft.latitude}
							longitude={draft.longitude}
							onPick={applyPoint}
							onAvailabilityChange={setMapAvailable}
						/>

						<div className="flex flex-wrap items-center justify-between gap-3">
							<Button type="button" variant="outline" size="sm" onClick={useMyLocation} loading={geo.status === "locating"}>
								<LocateFixed />
								Отметить моё местоположение
							</Button>
							{draft.latitude != null && draft.longitude != null ? (
								<span className="inline-flex items-center gap-1.5 text-xs text-success">
									<Check className="size-3.5" />
									Точка выбрана · {draft.latitude.toFixed(5)}, {draft.longitude.toFixed(5)}
								</span>
							) : (
								shown("point") && <span role="alert" className="text-xs font-medium text-destructive">{shown("point")}</span>
							)}
						</div>
					</Section>

					<div className="surface p-4 lg:hidden">
						<Button type="submit" size="lg" className="w-full" loading={saving}>
							<Rocket />
							Опубликовать игру
						</Button>
						<p className="mt-2 text-center text-xs text-muted-foreground">Вы станете организатором и первым участником.</p>
					</div>
				</form>

				<aside className="hidden lg:block">
					<div className="sticky top-24 space-y-4">
						<p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Так игру увидят в ленте</p>
						<RequestTile
							preview
							request={{
								id: "preview",
								title: draft.title.trim() || "Название игры",
								sportName: sport?.name ?? "Вид спорта",
								maxPlayers: draft.maxPlayers || sport?.minPlayers || 2,
								currentPlayers: 1,
								eventDate: when?.toISOString() ?? "",
								addressText: draft.address.trim() || "Адрес площадки",
								registrationOpen: true,
							}}
						/>
						<div className="surface p-4">
							<div className="mb-3 flex items-center justify-between text-sm">
								<span className="font-semibold">Готовность</span>
								<span className="text-muted-foreground">
									{doneCount} из {steps.length}
								</span>
							</div>
							<ul className="space-y-1">
								{steps.map((step) => (
									<li key={step.id}>
										<button
											type="button"
											onClick={() => document.getElementById(step.id)?.scrollIntoView({ behavior: "smooth", block: "start" })}
											className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm transition-colors hover:bg-secondary"
										>
											{step.done ? (
												<Check className="size-4 text-success" />
											) : (
												<CircleDashed className="size-4 text-muted-foreground" />
											)}
											<span className={step.done ? "text-foreground" : "text-muted-foreground"}>{step.label}</span>
										</button>
									</li>
								))}
							</ul>
							<Button type="submit" form="create-game" size="lg" className="mt-4 w-full" loading={saving}>
								<Rocket />
								Опубликовать игру
							</Button>
							<p className="mt-2 text-center text-xs text-muted-foreground">Вы станете организатором и первым участником.</p>
						</div>
					</div>
				</aside>
			</div>
		</div>
	);
}

interface SectionProps {
	id: string;
	step: number;
	title: string;
	description: string;
	done: boolean;
	children: ReactNode;
}

function Section({ id, step, title, description, done, children }: SectionProps) {
	return (
		<section id={id} aria-labelledby={`${id}-title`} className="surface scroll-mt-24 p-4 sm:p-6">
			<div className="mb-5 flex items-start gap-3">
				<span
					className={cn(
						"flex size-8 shrink-0 items-center justify-center rounded-full border text-sm font-bold transition-colors duration-300",
						done ? "border-primary bg-primary text-primary-foreground" : "border-border bg-secondary text-muted-foreground",
					)}
				>
					{done ? <Check className="size-4" /> : step}
				</span>
				<div>
					<h2 id={`${id}-title`} className="font-display text-lg font-semibold leading-tight">
						{title}
					</h2>
					<p className="mt-1 text-sm text-muted-foreground">{description}</p>
				</div>
			</div>
			<div className="space-y-5">{children}</div>
		</section>
	);
}
