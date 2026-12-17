import { useEffect, useState } from "react";
import { Check, X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { UserAvatar } from "@/components/common/UserAvatar";
import type { GameOutcome, RoundResultDetailsDto, VoteDto } from "@/hooks/useRequestDetail";
import { formatDateTime, plural } from "@/lib/format";
import { formatRatingChange, outcomeLabel, outcomeVariant, ROUND_STATUS } from "@/lib/gameResults";
import { cn } from "@/lib/utils";

const nameOf = (usernames: Record<string, string>, id: string) => usernames[id] ?? `Игрок ${id.slice(0, 6)}`;

/* ------------------------------------------------------------------ */
/*  Список раундов с результатами                                      */
/* ------------------------------------------------------------------ */

interface RoundsListProps {
	rounds: RoundResultDetailsDto[];
	usernames: Record<string, string>;
	// голоса показываем только у идущей игры
	votes?: VoteDto[];
	currentUserId?: string;
}

export function RoundsList({ rounds, usernames, votes, currentUserId }: RoundsListProps) {
	return (
		<div className="space-y-3">
			{rounds.map((round) => {
				const status = ROUND_STATUS[round.status] ?? ROUND_STATUS.PENDING;
				const roundVotes = votes?.filter((v) => v.roundNumber === round.roundNumber) ?? [];
				return (
					<div key={round.id} className="rounded-2xl border border-border/80 bg-background/40 p-4">
						<div className="mb-3 flex flex-wrap items-center justify-between gap-2">
							<div>
								<p className="font-semibold">Раунд {round.roundNumber}</p>
								<p className="text-xs text-muted-foreground">Записан {formatDateTime(round.createdAt)}</p>
							</div>
							<div className="flex items-center gap-2">
								{votes && round.status === "PENDING" && (
									<span className="text-xs text-muted-foreground">
										Голосов: {roundVotes.length} из {round.players.length}
									</span>
								)}
								<Badge variant={status.variant}>{status.label}</Badge>
							</div>
						</div>
						<ul className="divide-y divide-border/60">
							{round.players.map((p) => {
								const vote = roundVotes.find((v) => v.voterId === p.userId);
								return (
									<li key={p.userId} className="flex items-center gap-3 py-2">
										<UserAvatar seed={p.userId} name={usernames[p.userId]} size="sm" />
										<span className="min-w-0 flex-1 truncate text-sm">
											{nameOf(usernames, p.userId)}
											{p.userId === currentUserId && <span className="text-muted-foreground"> (вы)</span>}
										</span>
										{vote &&
											(vote.is_agreed ? (
												<Check className="size-4 text-success" aria-label="Подтвердил результат" />
											) : (
												<X className="size-4 text-destructive" aria-label="Оспорил результат" />
											))}
										{/* до подтверждения раунда рейтинг не пересчитан (там 0) */}
										{round.status === "CONFIRMED" && p.ratingChange != null && (
											<span
												className={cn(
													"w-12 text-right text-sm font-semibold tabular-nums",
													p.ratingChange >= 0 ? "text-success" : "text-destructive",
												)}
											>
												{formatRatingChange(p.ratingChange)}
											</span>
										)}
										<Badge variant={outcomeVariant(p.outcome)}>{outcomeLabel(p.outcome)}</Badge>
									</li>
								);
							})}
							{round.players.length === 0 && (
								<li className="py-2 text-sm text-muted-foreground">Нет данных об игроках этого раунда.</li>
							)}
						</ul>
					</div>
				);
			})}
		</div>
	);
}

/* ------------------------------------------------------------------ */
/*  Ввод результата раунда                                             */
/* ------------------------------------------------------------------ */

const OUTCOMES: { value: GameOutcome; label: string; active: string }[] = [
	{ value: "WIN", label: "Победа", active: "bg-success text-success-foreground" },
	{ value: "DRAW", label: "Ничья", active: "bg-foreground/85 text-background" },
	{ value: "LOSS", label: "Поражение", active: "bg-destructive text-destructive-foreground" },
];

interface RoundResultDialogProps {
	open: boolean;
	roundNumber: number;
	totalRounds: number;
	playerIds: string[];
	usernames: Record<string, string>;
	submitting: boolean;
	onOpenChange: (open: boolean) => void;
	onSubmit: (players: { userId: string; outcome: GameOutcome }[]) => void;
}

export function RoundResultDialog({
	open,
	roundNumber,
	totalRounds,
	playerIds,
	usernames,
	submitting,
	onOpenChange,
	onSubmit,
}: RoundResultDialogProps) {
	const [outcomes, setOutcomes] = useState<Record<string, GameOutcome>>({});

	useEffect(() => {
		if (open) setOutcomes({});
	}, [open, roundNumber]);

	const filled = playerIds.filter((id) => outcomes[id]).length;
	const canSubmit = playerIds.length >= 2 && filled === playerIds.length && !submitting;

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-lg">
				<DialogHeader>
					<DialogTitle>{totalRounds > 1 ? `Результат раунда ${roundNumber}` : "Результат игры"}</DialogTitle>
					<DialogDescription>
						Отметьте исход для каждого игрока. Затем игроки подтвердят результат — после этого пересчитается рейтинг.
					</DialogDescription>
				</DialogHeader>

				<ul className="space-y-2">
					{playerIds.map((id) => (
						<li
							key={id}
							className="flex flex-col gap-2 rounded-xl border border-border/80 bg-background/40 p-2.5 sm:flex-row sm:items-center"
						>
							<div className="flex min-w-0 flex-1 items-center gap-2.5">
								<UserAvatar seed={id} name={usernames[id]} size="sm" />
								<span className="truncate text-sm font-medium">{nameOf(usernames, id)}</span>
							</div>
							<div role="radiogroup" aria-label={`Исход для ${nameOf(usernames, id)}`} className="grid grid-cols-3 gap-1 rounded-lg bg-secondary p-1">
								{OUTCOMES.map((o) => {
									const active = outcomes[id] === o.value;
									return (
										<button
											key={o.value}
											type="button"
											role="radio"
											aria-checked={active}
											onClick={() => setOutcomes((prev) => ({ ...prev, [id]: o.value }))}
											className={cn(
												"rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors",
												active ? o.active : "text-muted-foreground hover:bg-background/60 hover:text-foreground",
											)}
										>
											{o.label}
										</button>
									);
								})}
							</div>
						</li>
					))}
				</ul>

				<DialogFooter className="items-center sm:justify-between">
					<span className="text-xs text-muted-foreground">
						Отмечено {filled} из {playerIds.length} {plural(playerIds.length, ["игрока", "игроков", "игроков"])}
					</span>
					<div className="flex gap-2">
						<Button variant="ghost" onClick={() => onOpenChange(false)} disabled={submitting}>
							Отмена
						</Button>
						<Button
							disabled={!canSubmit}
							loading={submitting}
							onClick={() => onSubmit(playerIds.map((userId) => ({ userId, outcome: outcomes[userId] })))}
						>
							Записать результат
						</Button>
					</div>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}

/* ------------------------------------------------------------------ */
/*  Голосование за результат раунда                                    */
/* ------------------------------------------------------------------ */

interface VoteDialogProps {
	round: RoundResultDetailsDto | null;
	totalRounds: number;
	usernames: Record<string, string>;
	currentUserId?: string;
	submitting: boolean;
	onClose: () => void;
	onVote: (agreed: boolean) => void;
}

export function VoteDialog({ round, totalRounds, usernames, currentUserId, submitting, onClose, onVote }: VoteDialogProps) {
	return (
		<Dialog open={!!round} onOpenChange={(open) => !open && onClose()}>
			<DialogContent className="sm:max-w-lg">
				<DialogHeader>
					<DialogTitle>
						{round && totalRounds > 1 ? `Проверьте результат раунда ${round.roundNumber}` : "Проверьте результат"}
					</DialogTitle>
					<DialogDescription>
						Организатор записал результат. Подтвердите, если всё верно, или оспорьте — тогда спор разберёт администратор.
					</DialogDescription>
				</DialogHeader>
				{round && (
					<ul className="divide-y divide-border/60 rounded-xl border border-border/80 bg-background/40 px-3">
						{round.players.map((p) => (
							<li key={p.userId} className="flex items-center gap-3 py-2.5">
								<UserAvatar seed={p.userId} name={usernames[p.userId]} size="sm" />
								<span className="min-w-0 flex-1 truncate text-sm">
									{nameOf(usernames, p.userId)}
									{p.userId === currentUserId && <span className="text-muted-foreground"> (вы)</span>}
								</span>
								<Badge variant={outcomeVariant(p.outcome)}>{outcomeLabel(p.outcome)}</Badge>
							</li>
						))}
					</ul>
				)}
				<DialogFooter>
					<Button variant="destructive-outline" onClick={() => onVote(false)} disabled={submitting}>
						<X />
						Оспорить
					</Button>
					<Button onClick={() => onVote(true)} loading={submitting}>
						<Check />
						Всё верно
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
