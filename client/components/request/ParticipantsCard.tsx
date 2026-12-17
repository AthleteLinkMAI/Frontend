import { Link } from "react-router-dom";
import { Check, Crown, MoreHorizontal, UserMinus, UserRound, Users, X } from "lucide-react";
import type { ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { UserAvatar } from "@/components/common/UserAvatar";
import type { Participant, PendingJoinRequest } from "@/hooks/useRequestDetail";
import { cn } from "@/lib/utils";

export interface ParticipantMenuAction {
	label: string;
	icon: ReactNode;
	onSelect: (userId: string) => void;
	destructive?: boolean;
	visible?: (participant: Participant) => boolean;
}

interface ParticipantsCardProps {
	participants: Participant[];
	maxPlayers: number;
	usernames: Record<string, string>;
	currentUserId?: string;
	organizerId: string;
	canManage: boolean;
	joinRequests?: PendingJoinRequest[];
	busyKey?: string | null;
	onKick: (userId: string) => void;
	onDecide: (request: PendingJoinRequest, accepted: boolean) => void;
	extraActions?: ParticipantMenuAction[];
	className?: string;
}

function ParticipantRow({
	userId,
	name,
	badges,
	actions,
	dimmed,
}: {
	userId: string;
	name: string;
	badges?: ReactNode;
	actions?: ReactNode;
	dimmed?: boolean;
}) {
	return (
		<li className={cn("flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-secondary/60", dimmed && "opacity-55")}>
			<Link to={`/user/${userId}`} className="flex min-w-0 flex-1 items-center gap-3">
				<UserAvatar seed={userId} name={name} size="md" />
				<div className="min-w-0">
					<p className="truncate text-sm font-medium hover:text-primary">{name}</p>
					{badges && <div className="mt-0.5 flex flex-wrap gap-1">{badges}</div>}
				</div>
			</Link>
			{actions}
		</li>
	);
}

export function ParticipantsCard({
	participants,
	maxPlayers,
	usernames,
	currentUserId,
	organizerId,
	canManage,
	joinRequests = [],
	busyKey,
	onKick,
	onDecide,
	extraActions = [],
	className,
}: ParticipantsCardProps) {
	const nameOf = (id: string) => usernames[id] ?? `Игрок ${id.slice(0, 6)}`;

	const accepted = participants
		.filter((p) => p.status === "ACCEPTED")
		.sort((a, b) => {
			if (a.userId === organizerId) return -1;
			if (b.userId === organizerId) return 1;
			return new Date(a.joinedAt ?? 0).getTime() - new Date(b.joinedAt ?? 0).getTime();
		});
	const pending = participants.filter((p) => p.status === "PENDING");
	const kicked = participants.filter((p) => p.status === "KICKED");
	const freeSlots = Math.max(0, maxPlayers - accepted.length);

	const menuFor = (p: Participant) => {
		const isSelf = p.userId === currentUserId;
		const custom = extraActions.filter((a) => (a.visible ? a.visible(p) : true));
		const canKick = canManage && !isSelf && p.userId !== organizerId;
		if (isSelf || (!canKick && custom.length === 0)) return null;
		return (
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<Button variant="ghost" size="icon-sm" aria-label={`Действия с игроком ${nameOf(p.userId)}`}>
						<MoreHorizontal />
					</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent align="end" className="w-52">
					<DropdownMenuItem asChild>
						<Link to={`/user/${p.userId}`}>
							<UserRound />
							Профиль
						</Link>
					</DropdownMenuItem>
					{custom.map((action) => (
						<DropdownMenuItem
							key={action.label}
							onSelect={() => action.onSelect(p.userId)}
							className={action.destructive ? "text-destructive focus:text-destructive" : undefined}
						>
							{action.icon}
							{action.label}
						</DropdownMenuItem>
					))}
					{canKick && (
						<>
							<DropdownMenuSeparator />
							<DropdownMenuItem
								onSelect={() => onKick(p.userId)}
								className="text-destructive focus:text-destructive"
							>
								<UserMinus />
								Исключить из игры
							</DropdownMenuItem>
						</>
					)}
				</DropdownMenuContent>
			</DropdownMenu>
		);
	};

	return (
		<Card className={className}>
			<CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
				<CardTitle className="flex items-center gap-2">
					<Users className="size-5 text-primary" />
					Участники
				</CardTitle>
				<span className="text-sm font-medium text-muted-foreground tabular-nums">
					{accepted.length} / {maxPlayers}
				</span>
			</CardHeader>
			<CardContent className="space-y-5 pt-0">
				{canManage && joinRequests.length > 0 && (
					<section className="rounded-2xl border border-primary/25 bg-primary/[0.06] p-3">
						<p className="mb-2 flex items-center gap-2 px-1 text-sm font-semibold">
							Заявки на участие
							<span className="rounded-full bg-primary px-2 text-xs font-bold text-primary-foreground">
								{joinRequests.length}
							</span>
						</p>
						<ul className="space-y-1">
							{joinRequests.map((request) => (
								<ParticipantRow
									key={request.participantId}
									userId={request.userId}
									name={nameOf(request.userId)}
									badges={<span className="text-xs text-muted-foreground">Хочет присоединиться</span>}
									actions={
										<div className="flex shrink-0 gap-1.5">
											<Button
												size="sm"
												variant="success"
												loading={busyKey === `accept:${request.participantId}`}
												disabled={!!busyKey || freeSlots === 0}
												onClick={() => onDecide(request, true)}
												title={freeSlots === 0 ? "Свободных мест нет" : undefined}
											>
												<Check />
												<span className="hidden sm:inline">Принять</span>
											</Button>
											<Button
												size="sm"
												variant="ghost"
												className="text-destructive hover:bg-destructive/10 hover:text-destructive"
												loading={busyKey === `decline:${request.participantId}`}
												disabled={!!busyKey}
												onClick={() => onDecide(request, false)}
												aria-label="Отклонить"
											>
												<X />
												<span className="hidden sm:inline">Отклонить</span>
											</Button>
										</div>
									}
								/>
							))}
						</ul>
					</section>
				)}

				<ul className="space-y-0.5">
					{accepted.map((p) => (
						<ParticipantRow
							key={p.userId}
							userId={p.userId}
							name={nameOf(p.userId)}
							badges={
								<>
									{p.userId === organizerId && (
										<Badge variant="default" className="px-2 py-0 text-[11px]">
											<Crown />
											Организатор
										</Badge>
									)}
									{p.userId === currentUserId && (
										<Badge variant="secondary" className="px-2 py-0 text-[11px]">
											Вы
										</Badge>
									)}
								</>
							}
							actions={menuFor(p)}
						/>
					))}
				</ul>

				{freeSlots > 0 && (
					<div className="flex flex-wrap items-center gap-2 px-2">
						{Array.from({ length: Math.min(freeSlots, 8) }).map((_, i) => (
							<span key={i} className="size-8 rounded-full border border-dashed border-border bg-secondary/30" />
						))}
						<span className="text-xs text-muted-foreground">
							{freeSlots > 8 ? `и ещё ${freeSlots - 8}` : ""} свободно
						</span>
					</div>
				)}

				{!canManage && pending.length > 0 && (
					<p className="px-2 text-xs text-muted-foreground">Ждут подтверждения организатора: {pending.length}</p>
				)}

				{kicked.length > 0 && (
					<div>
						<p className="mb-1 px-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Исключены</p>
						<ul className="space-y-0.5">
							{kicked.map((p) => (
								<ParticipantRow key={p.userId} userId={p.userId} name={nameOf(p.userId)} dimmed />
							))}
						</ul>
					</div>
				)}
			</CardContent>
		</Card>
	);
}
