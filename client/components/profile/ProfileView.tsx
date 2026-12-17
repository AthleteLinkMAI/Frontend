import { useMemo, type ComponentType, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useQueries } from "@tanstack/react-query";
import { AlertTriangle, CalendarDays, ChevronRight, Compass, History, Medal, ShieldCheck, Swords, Target, Trophy } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Callout } from "@/components/common/Callout";
import { EmptyState } from "@/components/common/EmptyState";
import { RankBadge, RankEmblem, SportIcon } from "@/components/common/badges";
import { UserAvatar } from "@/components/common/UserAvatar";
import {
	usePlayerMatches,
	usePlayerStats,
	type BestSport,
	type CommonStatsDto,
	type OtherSport,
	type PlayerRound,
	type RankDto,
} from "@/hooks/usePublicProfile";
import { fetchRequestDetail } from "@/hooks/useRequestDetail";
import { errorMessage } from "@/lib/errors";
import { isEmailVerified } from "@/lib/emailVerification";
import { formatAge, formatDate, formatDateTime, plural } from "@/lib/format";
import { formatRatingChange, outcomeLabel } from "@/lib/gameResults";
import { isOpenEndedMax, RANK_ORDER, rankMeta, rankProgress, type RankName } from "@/lib/ranks";
import { sportEmoji } from "@/lib/sports";
import { cn } from "@/lib/utils";

export const fullNameOf = (common: Pick<CommonStatsDto, "name" | "surname">) =>
	[common.name, common.surname].filter(Boolean).join(" ") || null;

interface ProfileViewProps {
	userId: string;
	common: CommonStatsDto;
	isSelf: boolean;
	actions?: ReactNode;
}

export function ProfileView({ userId, common, isSelf, actions }: ProfileViewProps) {
	const stats = usePlayerStats(userId);
	const summary = stats.data?.summary;
	const best = stats.data?.bestSport;
	const hasStats = !!summary && summary.roundsPlayed > 0;

	return (
		<div className="space-y-6">
			<ProfileHero common={common} isSelf={isSelf} actions={actions} />

			{stats.isPending ? (
				<div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
					{Array.from({ length: 4 }, (_, i) => (
						<Skeleton key={i} className="h-[104px] rounded-2xl" />
					))}
				</div>
			) : stats.isError ? (
				<Callout variant="destructive" icon={<AlertTriangle />} title="Не удалось загрузить статистику">
					<p>{errorMessage(stats.error)}</p>
					<Button variant="link" size="sm" className="mt-1" onClick={() => stats.refetch()}>
						Повторить
					</Button>
				</Callout>
			) : hasStats && summary ? (
				<>
					<div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
						<StatTile icon={Swords} label="Раундов сыграно" value={summary.roundsPlayed} />
						<StatTile
							icon={Trophy}
							label="Победы"
							value={summary.wins}
							sub={`${summary.draws} ${plural(summary.draws, ["ничья", "ничьи", "ничьих"])} · ${summary.losses} ${plural(summary.losses, ["поражение", "поражения", "поражений"])}`}
						/>
						<StatTile
							icon={Target}
							label="Процент побед"
							value={`${Math.round((summary.wins / summary.roundsPlayed) * 100)}%`}
							sub={`${summary.sportsPlayed} ${plural(summary.sportsPlayed, ["вид спорта", "вида спорта", "видов спорта"])}`}
						/>
						<StatTile
							icon={Medal}
							label="Лучшее место"
							value={best ? `#${best.leaderboardPlace}` : "—"}
							sub={best ? `в рейтинге «${best.sportId}»` : undefined}
							to={best ? `/leaderboard?sport=${encodeURIComponent(best.sportId)}` : undefined}
						/>
					</div>

					<div className="grid items-start gap-6 lg:grid-cols-2">
						{best && <BestSportCard best={best} />}
						<MatchHistory userId={userId} isSelf={isSelf} />
					</div>

					{(stats.data?.otherSports.length ?? 0) > 0 && <OtherSports items={stats.data?.otherSports ?? []} />}
				</>
			) : (
				<div className="surface">
					<EmptyState
						icon={<Trophy />}
						title={isSelf ? "Статистика появится после первой игры" : "Пока без сыгранных игр"}
						description={
							isSelf
								? "Сыграйте хотя бы один раунд — здесь появятся ранг, рейтинг, процент побед и история игр. Стартовый рейтинг — 1000 очков, ранг «Золото»."
								: "Когда игрок завершит первую игру, здесь появятся его ранг и история."
						}
						action={
							isSelf && (
								<Button asChild>
									<Link to="/requests">
										<Compass />
										Найти игру
									</Link>
								</Button>
							)
						}
					/>
				</div>
			)}
		</div>
	);
}

function ProfileHero({ common, isSelf, actions }: { common: CommonStatsDto; isSelf: boolean; actions?: ReactNode }) {
	const fullName = fullNameOf(common);
	return (
		<section className="surface relative overflow-hidden p-5 sm:p-8">
			<div aria-hidden className="pointer-events-none absolute -right-20 -top-28 size-80 rounded-full bg-primary/10 blur-3xl" />
			<div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
				<UserAvatar seed={common.id} name={common.nickname} size="xl" className="ring-4" />
				<div className="min-w-0 flex-1">
					<div className="flex flex-wrap items-center gap-2">
						<h1 className="break-words font-display text-2xl font-semibold leading-tight sm:text-3xl">
							{fullName ?? `@${common.nickname}`}
						</h1>
						{common.role === "ADMIN" && (
							<Badge>
								<ShieldCheck />
								Администратор
							</Badge>
						)}
						{common.role === "MODERATOR" && (
							<Badge variant="info">
								<ShieldCheck />
								Модератор
							</Badge>
						)}
					</div>
					{fullName && <p className="mt-0.5 text-muted-foreground">@{common.nickname}</p>}
					<div className="mt-3 flex flex-wrap gap-2">
						{common.age > 0 && <Badge variant="secondary">{formatAge(common.age)}</Badge>}
						{common.registrationDate && (
							<Badge variant="secondary">
								<CalendarDays />С нами с {formatDate(common.registrationDate)}
							</Badge>
						)}
						{isSelf && !isEmailVerified(common.id, common.isVerified) && <Badge variant="warning">Почта не подтверждена</Badge>}
					</div>
				</div>
				{actions && <div className="flex flex-wrap gap-2 sm:flex-col sm:items-stretch lg:flex-row">{actions}</div>}
			</div>
		</section>
	);
}

interface StatTileProps {
	icon: ComponentType<{ className?: string }>;
	label: string;
	value: ReactNode;
	sub?: string;
	to?: string;
}

function StatTile({ icon: Icon, label, value, sub, to }: StatTileProps) {
	const body = (
		<>
			<div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
				<Icon className="size-4 text-primary" />
				{label}
			</div>
			<p className="mt-2 font-display text-2xl font-semibold tabular-nums">{value}</p>
			{sub && <p className="mt-1 truncate text-xs text-muted-foreground">{sub}</p>}
		</>
	);
	return to ? (
		<Link to={to} className="surface surface-interactive block p-4">
			{body}
		</Link>
	) : (
		<div className="surface p-4">{body}</div>
	);
}

const nextRank = (name: string): RankName | null => {
	const index = RANK_ORDER.indexOf(name as RankName);
	return index >= 0 && index < RANK_ORDER.length - 1 ? RANK_ORDER[index + 1] : null;
};

function RankProgress({ score, rank, next }: { score: number; rank: RankDto; next: number | null }) {
	const following = nextRank(rank.name);
	const maxed = next == null || !following || isOpenEndedMax(rank.scoreMax);
	const left = maxed ? 0 : Math.max(0, next - score);
	return (
		<div>
			<div className="mb-2 flex items-center justify-between gap-2 text-xs text-muted-foreground">
				<span>{maxed ? "Высший ранг — так держать!" : `До ранга «${rankMeta(following).label}»`}</span>
				{!maxed && (
					<span className="font-semibold text-foreground">
						{left} {plural(left, ["очко", "очка", "очков"])}
					</span>
				)}
			</div>
			<Progress value={rankProgress(score, rank.scoreMin, rank.scoreMax)} className="h-2" />
			{!maxed && (
				<div className="mt-1.5 flex justify-between text-[11px] tabular-nums text-muted-foreground">
					<span>{rank.scoreMin}</span>
					<span>{next}</span>
				</div>
			)}
		</div>
	);
}

function BestSportCard({ best }: { best: BestSport }) {
	const meta = rankMeta(best.rank.name);
	return (
		<section className="surface relative overflow-hidden p-5 sm:p-6">
			<div
				aria-hidden
				className="pointer-events-none absolute inset-0"
				style={{ background: `radial-gradient(520px 240px at 90% -10%, ${meta.color}26, transparent 70%)` }}
			/>
			<div className="relative">
				<p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">Лучший вид спорта</p>
				<div className="mt-4 flex items-center gap-4">
					<RankEmblem rank={best.rank.name} className="size-20" />
					<div className="min-w-0">
						<p className="flex items-center gap-2 truncate font-semibold">
							<span aria-hidden>{sportEmoji(best.sportId)}</span>
							{best.sportId}
						</p>
						<p className="font-display text-2xl font-semibold" style={{ color: meta.color }}>
							{meta.label}
						</p>
						<p className="text-sm text-muted-foreground">
							{best.score} {plural(best.score, ["очко", "очка", "очков"])} рейтинга
						</p>
					</div>
				</div>
				<div className="mt-5">
					<RankProgress score={best.score} rank={best.rank} next={best.nextRankScore} />
				</div>
				<div className="mt-5 grid grid-cols-3 gap-2">
					<MiniStat label="Место" value={`#${best.leaderboardPlace}`} />
					<MiniStat label="Побед" value={best.wins} />
					<MiniStat label="Побед, %" value={`${Math.round(best.winRatePercent)}%`} />
				</div>
			</div>
		</section>
	);
}

function MiniStat({ label, value }: { label: string; value: ReactNode }) {
	return (
		<div className="rounded-xl border border-border bg-background/40 px-3 py-2.5 text-center">
			<p className="font-display text-lg font-semibold tabular-nums">{value}</p>
			<p className="text-[11px] text-muted-foreground">{label}</p>
		</div>
	);
}

function OtherSports({ items }: { items: OtherSport[] }) {
	return (
		<section className="surface p-5 sm:p-6">
			<h2 className="font-display text-lg font-semibold">Другие виды спорта</h2>
			<ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
				{items.map((sport) => (
					<li key={sport.sportId} className="rounded-xl border border-border bg-secondary/40 p-3">
						<div className="flex items-center gap-3">
							<SportIcon sport={sport.sportId} size="sm" />
							<div className="min-w-0 flex-1">
								<p className="truncate text-sm font-semibold">{sport.sportId}</p>
								<p className="text-xs text-muted-foreground">
									{sport.score} {plural(sport.score, ["очко", "очка", "очков"])}
								</p>
							</div>
							<RankBadge rank={sport.rank.name} />
						</div>
						<Progress
							value={rankProgress(sport.score, sport.rank.scoreMin, sport.rank.scoreMax)}
							className="mt-3 h-1.5"
						/>
					</li>
				))}
			</ul>
		</section>
	);
}

interface GameGroup {
	requestId: string;
	sportId: string;
	at: string;
	rounds: PlayerRound[];
}

const OUTCOME_CHIP: Record<PlayerRound["outcome"], string> = {
	WIN: "border-success/40 bg-success/15 text-success",
	DRAW: "border-border bg-secondary text-muted-foreground",
	LOSS: "border-destructive/40 bg-destructive/15 text-destructive",
};

function MatchHistory({ userId, isSelf }: { userId: string; isSelf: boolean }) {
	const matches = usePlayerMatches(userId);

	// Раунды одной игры идут подряд — собираем их в одну строку
	const games = useMemo(() => {
		const groups: GameGroup[] = [];
		for (const round of matches.data?.pages.flat() ?? []) {
			const last = groups[groups.length - 1];
			if (last && last.requestId === round.activityRequestId) last.rounds.push(round);
			else groups.push({ requestId: round.activityRequestId, sportId: round.sportId, at: round.createdAt, rounds: [round] });
		}
		return groups;
	}, [matches.data]);

	const requestIds = useMemo(() => [...new Set(games.map((g) => g.requestId))], [games]);
	const details = useQueries({
		queries: requestIds.map((id) => ({
			queryKey: ["request", id],
			queryFn: () => fetchRequestDetail(id),
			staleTime: 5 * 60_000,
			retry: false,
		})),
	});
	const titles = new Map(requestIds.map((id, i) => [id, details[i]?.data?.title]));

	return (
		<section className="surface p-5 sm:p-6">
			<h2 className="flex items-center gap-2 font-display text-lg font-semibold">
				<History className="size-5 text-primary" />
				История игр
			</h2>
			{matches.isPending ? (
				<div className="mt-4 space-y-3">
					{Array.from({ length: 3 }, (_, i) => (
						<Skeleton key={i} className="h-12" />
					))}
				</div>
			) : games.length === 0 ? (
				<p className="mt-3 text-sm text-muted-foreground">
					{isSelf ? "Здесь появятся ваши сыгранные раунды." : "Сыгранных раундов пока нет."}
				</p>
			) : (
				<ul className="mt-3 divide-y divide-border/70">
					{games.map((game) => {
						const rated = game.rounds.filter((r) => r.ratingChange != null);
						const delta = rated.reduce((sum, r) => sum + (r.ratingChange ?? 0), 0);
						return (
							<li key={`${game.requestId}-${game.at}`}>
								<Link
									to={`/requests/${game.requestId}`}
									className="group -mx-2 flex items-center gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-secondary/60"
								>
									<SportIcon sport={game.sportId} size="sm" />
									<div className="min-w-0 flex-1">
										<p className="truncate text-sm font-semibold transition-colors group-hover:text-primary">
											{titles.get(game.requestId) ?? game.sportId}
										</p>
										<p className="text-xs text-muted-foreground">
											{formatDateTime(game.at)} · {game.rounds.length}{" "}
											{plural(game.rounds.length, ["раунд", "раунда", "раундов"])}
										</p>
									</div>
									<div className="hidden items-center gap-1 sm:flex">
										{[...game.rounds]
											.sort((a, b) => a.roundNumber - b.roundNumber)
											.map((round) => (
												<span
													key={round.roundResultId}
													title={`Раунд ${round.roundNumber}: ${outcomeLabel(round.outcome)}${round.ratingChange != null ? ` (${formatRatingChange(round.ratingChange)})` : ""}`}
													className={cn(
														"flex size-6 items-center justify-center rounded-md border text-[11px] font-bold",
														OUTCOME_CHIP[round.outcome],
													)}
												>
													{round.roundNumber}
												</span>
											))}
									</div>
									{rated.length > 0 && (
										<span
											className={cn(
												"w-12 text-right text-sm font-semibold tabular-nums",
												delta > 0 ? "text-success" : delta < 0 ? "text-destructive" : "text-muted-foreground",
											)}
										>
											{formatRatingChange(delta)}
										</span>
									)}
									<ChevronRight className="size-4 shrink-0 text-muted-foreground" />
								</Link>
							</li>
						);
					})}
				</ul>
			)}
			{matches.hasNextPage && (
				<Button
					variant="secondary"
					size="sm"
					className="mt-3 w-full"
					onClick={() => matches.fetchNextPage()}
					loading={matches.isFetchingNextPage}
				>
					Показать ещё
				</Button>
			)}
		</section>
	);
}

export function ProfileSkeleton() {
	return (
		<div className="space-y-6">
			<div className="surface flex items-center gap-5 p-5 sm:p-8">
				<Skeleton className="size-24 rounded-full" />
				<div className="flex-1 space-y-3">
					<Skeleton className="h-7 w-56" />
					<Skeleton className="h-4 w-32" />
					<Skeleton className="h-6 w-64" />
				</div>
			</div>
			<div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
				{Array.from({ length: 4 }, (_, i) => (
					<Skeleton key={i} className="h-[104px] rounded-2xl" />
				))}
			</div>
		</div>
	);
}
