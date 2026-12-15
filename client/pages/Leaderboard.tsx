import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AlertTriangle, Compass, Crown, Trophy } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Callout } from "@/components/common/Callout";
import { EmptyState } from "@/components/common/EmptyState";
import { PageHeader } from "@/components/common/PageHeader";
import { Chip } from "@/components/common/Segmented";
import { RankBadge, RankEmblem } from "@/components/common/badges";
import { UserAvatar } from "@/components/common/UserAvatar";
import { useAuth } from "@/hooks/useAuth";
import { useLeaderboard, type LeaderboardEntry } from "@/hooks/useLeaderboard";
import { usePlayerSportDetails } from "@/hooks/usePublicProfile";
import { useSports } from "@/hooks/useSports";
import { errorMessage } from "@/lib/errors";
import { plural } from "@/lib/format";
import { isOpenEndedMax, RANK_ORDER, RANKS } from "@/lib/ranks";
import { sportEmoji } from "@/lib/sports";
import { cn } from "@/lib/utils";

const winRate = (e: Pick<LeaderboardEntry, "wins" | "losses" | "draws">) => {
	const total = e.wins + e.losses + e.draws;
	return total ? Math.round((e.wins / total) * 100) : 0;
};

export default function Leaderboard() {
	const { user } = useAuth();
	const { data: sports = [], isPending: sportsLoading } = useSports();
	const [params, setParams] = useSearchParams();
	const requested = params.get("sport");
	const sportId = sports.find((s) => s.id === requested)?.id ?? sports[0]?.id ?? null;

	const board = useLeaderboard(sportId);
	const mine = usePlayerSportDetails(user?.id, sportId);
	const entries = board.entries;
	const podium = entries.slice(0, 3);
	const myEntry = entries.find((e) => e.userId === user?.id);

	const sentinel = useRef<HTMLDivElement>(null);
	const { hasNextPage, isFetchingNextPage, fetchNextPage } = board;
	useEffect(() => {
		const el = sentinel.current;
		if (!el) return;
		const observer = new IntersectionObserver(
			([entry]) => {
				if (entry.isIntersecting && hasNextPage && !isFetchingNextPage) void fetchNextPage();
			},
			{ rootMargin: "300px" },
		);
		observer.observe(el);
		return () => observer.disconnect();
	}, [hasNextPage, isFetchingNextPage, fetchNextPage]);

	const selectSport = (id: string) => setParams({ sport: id }, { replace: true });

	const scrollToMe = () =>
		document.getElementById(`row-${user?.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });

	let content: ReactNode;
	if (sportsLoading || board.isLoading) {
		content = (
			<div className="space-y-2">
				{Array.from({ length: 6 }, (_, i) => (
					<Skeleton key={i} className="h-16 rounded-2xl" />
				))}
			</div>
		);
	} else if (board.isError) {
		content = (
			<Callout variant="destructive" icon={<AlertTriangle />} title="Не удалось загрузить рейтинг">
				<p>{errorMessage(board.error)}</p>
				<Button variant="link" size="sm" className="mt-1" onClick={() => board.refetch()}>
					Повторить
				</Button>
			</Callout>
		);
	} else if (entries.length === 0) {
		content = (
			<div className="surface">
				<EmptyState
					icon={<Trophy />}
					title="Рейтинг пока пуст"
					description={`Никто ещё не завершил игру в «${sportId ?? ""}». Сыграйте первым — и займите вершину.`}
					action={
						<Button asChild>
							<Link to={sportId ? `/requests?sport=${encodeURIComponent(sportId)}` : "/requests"}>
								<Compass />
								Найти игру
							</Link>
						</Button>
					}
				/>
			</div>
		);
	} else {
		content = (
			<>
				{podium.length > 0 && <Podium entries={podium} currentUserId={user?.id} />}
				<div className="surface overflow-hidden">
					<div className="hidden grid-cols-[56px_minmax(0,1fr)_120px_120px_90px] items-center gap-3 border-b border-border px-4 py-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground md:grid">
						<span>Место</span>
						<span>Игрок</span>
						<span>Ранг</span>
						<span className="text-right" title="Победы · ничьи · поражения">В · Н · П</span>
						<span className="text-right">Очки</span>
					</div>
					<ol>
						{entries.map((entry) => (
							<Row key={entry.userId} entry={entry} isMe={entry.userId === user?.id} />
						))}
					</ol>
					<div ref={sentinel} className="h-px" />
					{hasNextPage && (
						<div className="border-t border-border p-3">
							<Button variant="ghost" className="w-full" onClick={() => fetchNextPage()} loading={isFetchingNextPage}>
								Показать ещё
							</Button>
						</div>
					)}
				</div>
			</>
		);
	}

	return (
		<div className="animate-fade-in-up">
			<PageHeader
				eyebrow="Рейтинг"
				title="Лучшие игроки"
				description="Очки начисляются за победы и списываются за поражения. Все начинают с 1000 очков — ранга «Золото»."
			/>

			<div className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-none sm:mx-0 sm:flex-wrap sm:px-0">
				{sportsLoading
					? Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-9 w-28 rounded-full" />)
					: sports.map((s) => (
							<Chip key={s.id} active={s.id === sportId} onClick={() => selectSport(s.id)}>
								<span aria-hidden>{sportEmoji(s.name)}</span>
								{s.name}
							</Chip>
						))}
			</div>

			<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
				<div className="min-w-0 space-y-4">{content}</div>

				<aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
					<MyStanding
						loading={mine.isPending && !!user}
						details={mine.data ?? null}
						sportId={sportId}
						canScroll={!!myEntry}
						onScroll={scrollToMe}
					/>
					<RankLadder />
				</aside>
			</div>
		</div>
	);
}

function Podium({ entries, currentUserId }: { entries: LeaderboardEntry[]; currentUserId?: string }) {
	// 2 — 1 — 3: победитель в центре
	const order = [entries[1], entries[0], entries[2]].filter(Boolean);
	const medal = ["from-zinc-300/25", "from-primary/30", "from-orange-400/20"];
	const width = ["max-w-[220px]", "max-w-md", "max-w-2xl"][order.length - 1];
	return (
		<div
			className={cn("mx-auto grid w-full items-end gap-2 sm:gap-4", width)}
			style={{ gridTemplateColumns: `repeat(${order.length}, minmax(0, 1fr))` }}
		>
			{order.map((entry) => {
				const first = entry.place === 1;
				const styleIndex = entry.place === 1 ? 1 : entry.place === 2 ? 0 : 2;
				return (
					<Link
						key={entry.userId}
						to={entry.userId === currentUserId ? "/profile" : `/user/${entry.userId}`}
						className={cn(
							"surface surface-interactive relative flex flex-col items-center overflow-hidden bg-gradient-to-b to-transparent px-2 pb-4 text-center sm:px-4",
							medal[styleIndex],
							first ? "gold-glow pt-6 sm:pt-8" : "pt-4 sm:pt-5",
						)}
					>
						{first && <Crown className="absolute left-1/2 top-2 size-5 -translate-x-1/2 text-primary" />}
						<div className="relative">
							<UserAvatar seed={entry.userId} name={entry.nickname} size={first ? "lg" : "md"} />
							<span
								className={cn(
									"absolute -bottom-1 -right-1 flex size-6 items-center justify-center rounded-full text-xs font-bold ring-2 ring-background",
									first ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground",
								)}
							>
								{entry.place}
							</span>
						</div>
						<p className="mt-3 w-full truncate text-sm font-semibold">@{entry.nickname || "игрок"}</p>
						<p className={cn("font-display font-semibold tabular-nums", first ? "text-2xl text-primary" : "text-lg")}>
							{entry.score}
						</p>
						<p className="text-[11px] text-muted-foreground">{winRate(entry)}% побед</p>
					</Link>
				);
			})}
		</div>
	);
}

function Row({ entry, isMe }: { entry: LeaderboardEntry; isMe: boolean }) {
	return (
		<li id={`row-${entry.userId}`} className="border-b border-border/60 last:border-b-0">
			<Link
				to={isMe ? "/profile" : `/user/${entry.userId}`}
				className={cn(
					"grid grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 transition-colors hover:bg-secondary/60 md:grid-cols-[56px_minmax(0,1fr)_120px_120px_90px]",
					isMe && "bg-primary/[0.07] hover:bg-primary/10",
				)}
			>
				<span
					className={cn(
						"font-display text-base font-semibold tabular-nums",
						entry.place <= 3 ? "text-primary" : "text-muted-foreground",
					)}
				>
					#{entry.place}
				</span>
				<span className="flex min-w-0 items-center gap-3">
					<UserAvatar seed={entry.userId} name={entry.nickname} size="sm" />
					<span className="min-w-0">
						<span className="flex items-center gap-2">
							<span className="truncate text-sm font-semibold">@{entry.nickname || "игрок"}</span>
							{isMe && <Badge variant="solid" className="px-2 py-0 text-[10px]">Вы</Badge>}
						</span>
						<span className="block text-xs text-muted-foreground md:hidden">
							{entry.wins} {plural(entry.wins, ["победа", "победы", "побед"])} · {winRate(entry)}%
						</span>
					</span>
				</span>
				<span className="hidden md:block">
					<RankBadge rank={entry.rank.name} />
				</span>
				<span className="hidden text-right text-sm tabular-nums text-muted-foreground md:block">
					<span className="text-success">{entry.wins}</span> · {entry.draws} ·{" "}
					<span className="text-destructive">{entry.losses}</span>
				</span>
				<span className="text-right font-display text-base font-semibold tabular-nums">{entry.score}</span>
			</Link>
		</li>
	);
}

interface MyStandingProps {
	loading: boolean;
	details: { leaderboardPlace: number; score: number; rank: { name: string }; wins: number; roundsPlayed: number } | null;
	sportId: string | null;
	canScroll: boolean;
	onScroll: () => void;
}

function MyStanding({ loading, details, sportId, canScroll, onScroll }: MyStandingProps) {
	if (loading) return <Skeleton className="h-36 rounded-2xl" />;
	if (!details) {
		return (
			<div className="surface p-4">
				<p className="text-sm font-semibold">Вас пока нет в рейтинге</p>
				<p className="mt-1 text-sm text-muted-foreground">
					Сыграйте в «{sportId}», чтобы получить место и ранг.
				</p>
				<Button asChild size="sm" className="mt-3 w-full">
					<Link to={sportId ? `/requests?sport=${encodeURIComponent(sportId)}` : "/requests"}>
						<Compass />
						Найти игру
					</Link>
				</Button>
			</div>
		);
	}
	return (
		<div className="surface p-4">
			<p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">Ваше место</p>
			<div className="mt-3 flex items-center gap-3">
				<RankEmblem rank={details.rank.name} className="size-12" />
				<div>
					<p className="font-display text-2xl font-semibold tabular-nums">#{details.leaderboardPlace}</p>
					<p className="text-sm text-muted-foreground">
						{details.score} {plural(details.score, ["очко", "очка", "очков"])} · {details.wins}{" "}
						{plural(details.wins, ["победа", "победы", "побед"])}
					</p>
				</div>
			</div>
			{canScroll && (
				<Button variant="secondary" size="sm" className="mt-3 w-full" onClick={onScroll}>
					Показать в таблице
				</Button>
			)}
		</div>
	);
}

function RankLadder() {
	const ladder = useMemo(
		() =>
			RANK_ORDER.map((name, i) => {
				const next = RANK_ORDER[i + 1];
				const max = next ? RANKS[next].min - 1 : null;
				return { name, ...RANKS[name], max };
			}).reverse(),
		[],
	);
	return (
		<div className="surface p-4">
			<p className="mb-3 text-sm font-semibold">Ранги</p>
			<ul className="space-y-2">
				{ladder.map((rank) => (
					<li key={rank.name} className="flex items-center gap-3 text-sm">
						<img src={rank.emblem} alt="" className="size-7 object-contain" draggable={false} />
						<span className="flex-1 font-medium" style={{ color: rank.color }}>
							{rank.label}
						</span>
						<span className="tabular-nums text-muted-foreground">
							{rank.max == null || isOpenEndedMax(rank.max) ? `${rank.min}+` : `${rank.min}–${rank.max}`}
						</span>
					</li>
				))}
			</ul>
		</div>
	);
}
