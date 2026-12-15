import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AlertTriangle, CalendarCheck2, CalendarPlus, CalendarX2, Compass, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Callout } from "@/components/common/Callout";
import { EmptyState } from "@/components/common/EmptyState";
import { PageHeader } from "@/components/common/PageHeader";
import { Segmented } from "@/components/common/Segmented";
import { Spinner } from "@/components/common/Spinner";
import { RequestGrid, RequestTile, RequestTileSkeleton } from "@/components/request/RequestTile";
import { useAuth } from "@/hooks/useAuth";
import { useUserRequests, type UserRequestItem } from "@/hooks/useUserRequests";
import { errorMessage } from "@/lib/errors";
import { plural } from "@/lib/format";

type Tab = "upcoming" | "completed" | "cancelled";

const TABS: Record<Tab, { label: string; statuses: string[] }> = {
	upcoming: { label: "Предстоящие", statuses: ["PLANNED", "ACTIVE"] },
	completed: { label: "Завершённые", statuses: ["COMPLETED"] },
	cancelled: { label: "Отменённые", statuses: ["CANCELLED", "FROZEN"] },
};

// Предстоящих игр обычно немного — загружаем их целиком, чтобы показать по порядку
const UPCOMING_MAX_PAGES = 5;

const byDateAsc = (a: UserRequestItem, b: UserRequestItem) =>
	new Date(a.eventDate).getTime() - new Date(b.eventDate).getTime();

export default function Requests() {
	const { user } = useAuth();
	const [params, setParams] = useSearchParams();
	const tabParam = params.get("tab");
	const tab: Tab = tabParam === "completed" || tabParam === "cancelled" ? tabParam : "upcoming";
	const organizedOnly = params.get("mine") === "1";

	const update = (patch: Record<string, string | null>) =>
		setParams(
			(prev) => {
				const next = new URLSearchParams(prev);
				for (const [key, value] of Object.entries(patch)) {
					if (value == null) next.delete(key);
					else next.set(key, value);
				}
				return next;
			},
			{ replace: true },
		);

	const { statuses } = TABS[tab];
	const games = useUserRequests({ userId: user?.id, statuses, forOrganizer: organizedOnly });
	// Отдельно узнаём, какие из игр организует сам пользователь — чтобы пометить их
	const organized = useUserRequests({ userId: user?.id, statuses, forOrganizer: true, enabled: !organizedOnly });

	const { data, hasNextPage, isFetchingNextPage, fetchNextPage } = games;

	useEffect(() => {
		if (tab === "upcoming" && hasNextPage && !isFetchingNextPage && (data?.pages.length ?? 0) < UPCOMING_MAX_PAGES) {
			void fetchNextPage();
		}
	}, [tab, hasNextPage, isFetchingNextPage, data?.pages.length, fetchNextPage]);

	const items = useMemo(() => data?.pages.flatMap((p) => p.content) ?? [], [data]);
	const total = data?.pages[0]?.page.totalElements ?? 0;

	const organizedIds = useMemo(() => {
		if (organizedOnly) return new Set(items.map((r) => r.id));
		return new Set(organized.data?.pages.flatMap((p) => p.content.map((r) => r.id)) ?? []);
	}, [organizedOnly, items, organized.data]);

	const live = tab === "upcoming" ? items.filter((r) => r.status === "ACTIVE").sort(byDateAsc) : [];
	const rest = tab === "upcoming" ? items.filter((r) => r.status !== "ACTIVE").sort(byDateAsc) : items;

	// Подгрузка истории при прокрутке
	const sentinel = useRef<HTMLDivElement>(null);
	useEffect(() => {
		const el = sentinel.current;
		if (!el || tab === "upcoming") return;
		const observer = new IntersectionObserver(
			([entry]) => {
				if (entry.isIntersecting && hasNextPage && !isFetchingNextPage) void fetchNextPage();
			},
			{ rootMargin: "300px" },
		);
		observer.observe(el);
		return () => observer.disconnect();
	}, [tab, hasNextPage, isFetchingNextPage, fetchNextPage]);

	const tile = (request: UserRequestItem, index: number) => (
		<RequestTile
			key={request.id}
			request={request}
			index={index}
			organizer={organizedIds.has(request.id)}
			showStatus={request.status === "ACTIVE" || request.status === "FROZEN"}
		/>
	);

	let content: ReactNode;
	if (games.isPending) {
		content = (
			<RequestGrid>
				{Array.from({ length: 4 }, (_, i) => (
					<RequestTileSkeleton key={i} />
				))}
			</RequestGrid>
		);
	} else if (games.isError) {
		content = (
			<Callout variant="destructive" icon={<AlertTriangle />} title="Не удалось загрузить игры">
				<p>{errorMessage(games.error)}</p>
				<Button variant="link" size="sm" className="mt-1" onClick={() => games.refetch()}>
					Повторить
				</Button>
			</Callout>
		);
	} else if (items.length === 0) {
		content = <div className="surface">{emptyState(tab, organizedOnly)}</div>;
	} else if (tab === "upcoming") {
		content = (
			<div className="space-y-8">
				{live.length > 0 && (
					<Section
						title={
							<>
								<span className="relative flex size-2.5">
									<span className="absolute inline-flex size-full animate-ping rounded-full bg-warning opacity-60" />
									<span className="relative inline-flex size-2.5 rounded-full bg-warning" />
								</span>
								Идут сейчас
							</>
						}
						count={live.length}
					>
						<RequestGrid>{live.map(tile)}</RequestGrid>
					</Section>
				)}
				{rest.length > 0 && (
					<Section title="Запланированы" count={rest.length}>
						<RequestGrid>{rest.map(tile)}</RequestGrid>
					</Section>
				)}
			</div>
		);
	} else {
		content = (
			<>
				<RequestGrid>{items.map(tile)}</RequestGrid>
				<div ref={sentinel} className="h-px" />
				{hasNextPage && (
					<div className="mt-6 flex justify-center">
						<Button variant="secondary" onClick={() => fetchNextPage()} loading={isFetchingNextPage}>
							Показать ещё
						</Button>
					</div>
				)}
			</>
		);
	}

	return (
		<div className="animate-fade-in-up">
			<PageHeader
				title="Мои игры"
				description="Игры, которые вы организуете или в которых участвуете."
				hideActionsOnMobile
				actions={
					<>
						<Button asChild variant="secondary" size="lg">
							<Link to="/requests">
								<Compass />
								Найти игру
							</Link>
						</Button>
						<Button asChild size="lg">
							<Link to="/requests/create">
								<Plus />
								Создать игру
							</Link>
						</Button>
					</>
				}
			/>

			<div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
				<Segmented
					stretch
					label="Какие игры показать"
					value={tab}
					onChange={(value) => update({ tab: value === "upcoming" ? null : value })}
					options={(Object.keys(TABS) as Tab[]).map((key) => ({
						value: key,
						label: TABS[key].label,
						count: key === tab && data ? total : undefined,
					}))}
				/>
				<label className="flex cursor-pointer items-center gap-2.5 self-start rounded-xl px-1 py-1 text-sm text-foreground/85 sm:self-auto">
					<Switch checked={organizedOnly} onCheckedChange={(checked) => update({ mine: checked ? "1" : null })} />
					Только созданные мной
				</label>
			</div>

			{content}

			{tab === "upcoming" && isFetchingNextPage && (
				<div className="mt-6 flex justify-center text-muted-foreground">
					<Spinner />
				</div>
			)}
		</div>
	);
}

function Section({ title, count, children }: { title: ReactNode; count: number; children: ReactNode }) {
	return (
		<section>
			<h2 className="mb-3 flex items-center gap-2 font-display text-base font-semibold">
				{title}
				<span className="ml-auto font-sans text-xs font-normal text-muted-foreground">
					{count} {plural(count, ["игра", "игры", "игр"])}
				</span>
			</h2>
			{children}
		</section>
	);
}

function emptyState(tab: Tab, organizedOnly: boolean) {
	if (tab === "completed") {
		return (
			<EmptyState
				icon={<CalendarCheck2 />}
				title="Сыгранных игр пока нет"
				description="Когда игра завершится, она появится здесь вместе с результатами раундов."
				action={
					<Button asChild>
						<Link to="/requests">
							<Compass />
							Найти игру
						</Link>
					</Button>
				}
			/>
		);
	}
	if (tab === "cancelled") {
		return (
			<EmptyState
				icon={<CalendarX2 />}
				title="Отменённых игр нет"
				description="Сюда попадают игры, которые организатор отменил до начала."
			/>
		);
	}
	return (
		<EmptyState
			icon={<CalendarPlus />}
			title={organizedOnly ? "Вы ещё не создавали игр" : "Нет предстоящих игр"}
			description={
				organizedOnly
					? "Создайте заявку — выберите вид спорта, место и время, а игроки присоединятся сами."
					: "Запишитесь в игру из ленты или создайте свою — она появится здесь."
			}
			action={
				<>
					<Button asChild variant="secondary">
						<Link to="/requests">
							<Compass />
							Найти игру
						</Link>
					</Button>
					<Button asChild>
						<Link to="/requests/create">
							<Plus />
							Создать игру
						</Link>
					</Button>
				</>
			}
		/>
	);
}
