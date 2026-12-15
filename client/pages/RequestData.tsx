import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
	ArrowLeft,
	CalendarDays,
	CheckCircle2,
	Clock,
	ExternalLink,
	Flag,
	Hourglass,
	Lock,
	LogOut,
	MapPin,
	MessagesSquare,
	Play,
	Repeat,
	SearchX,
	ShieldAlert,
	Trophy,
	Unlock,
	Users,
	XCircle,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Callout } from "@/components/common/Callout";
import { useConfirm } from "@/components/common/ConfirmProvider";
import { EmptyState } from "@/components/common/EmptyState";
import { SportIcon, StatusBadge } from "@/components/common/badges";
import DisplayMap, { yandexMapsUrl } from "@/components/DisplayMap";
import { ParticipantsCard } from "@/components/request/ParticipantsCard";
import { RoundResultDialog, RoundsList, VoteDialog } from "@/components/request/Rounds";
import { ChatPanel } from "@/components/chat/ChatPanel";
import { ChatSheet } from "@/components/chat/ChatSheet";
import { ReportDialog, type ReportTarget } from "@/components/reports/ReportDialog";
import { useAuth } from "@/hooks/useAuth";
import { useLastMessage, type ChatMessage } from "@/hooks/useChat";
import { useIsDesktop } from "@/hooks/useMediaQuery";
import {
	useGameResult,
	useJoinRequests,
	useRequestDetail,
	useRoundResults,
	useRoundVotes,
	type GameOutcome,
	type PendingJoinRequest,
} from "@/hooks/useRequestDetail";
import { useSports } from "@/hooks/useSports";
import { useUserNames } from "@/hooks/useUserNames";
import { api } from "@/lib/apiClient";
import { errorMessage, isApiStatus } from "@/lib/errors";
import { formatEventDate, formatWeekday, plural } from "@/lib/format";

function InfoTile({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
	return (
		<div className="flex items-start gap-3 rounded-xl border border-border/70 bg-background/40 p-3.5">
			<span className="mt-0.5 text-primary [&_svg]:size-[18px]">{icon}</span>
			<div className="min-w-0 flex-1">
				<dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{label}</dt>
				<dd className="mt-0.5 text-sm font-medium text-foreground">{children}</dd>
			</div>
		</div>
	);
}

// На телефоне чат открывается во всплывающей панели — на странице только превью
function ChatLauncher({
	requestId,
	canRead,
	lockedReason,
	nameOf,
	onOpen,
}: {
	requestId: string;
	canRead: boolean;
	lockedReason: string;
	nameOf: (userId: string) => string;
	onOpen: () => void;
}) {
	const { data: last } = useLastMessage("request", requestId, canRead);
	const preview = !canRead
		? lockedReason
		: last
			? `${nameOf(last.senderId)}: ${last.message}`
			: "Сообщений пока нет — обсудите детали игры";
	return (
		<button
			onClick={onOpen}
			className="surface surface-interactive flex w-full items-center gap-3 p-4 text-left"
		>
			<span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
				{canRead ? <MessagesSquare className="size-5" /> : <Lock className="size-5" />}
			</span>
			<span className="min-w-0 flex-1">
				<span className="block font-semibold">Чат игры</span>
				<span className="block truncate text-sm text-muted-foreground">{preview}</span>
			</span>
			<span className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground">Открыть</span>
		</button>
	);
}

function RequestSkeleton() {
	return (
		<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] xl:grid-cols-[minmax(0,1fr)_420px]">
			<div className="space-y-6">
				<Skeleton className="h-80 rounded-2xl" />
				<Skeleton className="h-64 rounded-2xl" />
			</div>
			<Skeleton className="h-96 rounded-2xl" />
		</div>
	);
}

export default function RequestData() {
	const { id } = useParams<{ id: string }>();
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const confirm = useConfirm();
	const { user } = useAuth();

	const { data: request, isLoading, error } = useRequestDetail(id);
	const { data: sports } = useSports();

	const status = request?.status;
	const isOrganizer = !!request && !!user && request.organizerId === user.id;
	const me = request?.participants.find((p) => p.userId === user?.id);
	const myStatus = isOrganizer ? "ACCEPTED" : (me?.status ?? null);
	const isPlayer = myStatus === "ACCEPTED";
	const isActive = status === "ACTIVE";
	const isCompleted = status === "COMPLETED";

	const joinRequestsQuery = useJoinRequests(id, isOrganizer && status === "PLANNED");
	const roundsQuery = useRoundResults(id, isActive);
	const votesQuery = useRoundVotes(id, isActive && isPlayer);
	const resultQuery = useGameResult(id, isCompleted);

	const participantIds = useMemo(() => request?.participants.map((p) => p.userId) ?? [], [request]);
	const { data: usernames = {} } = useUserNames(participantIds);
	const nameOf = (userId: string) => usernames[userId] ?? "игрок";
	const reportName = (userId: string) => (usernames[userId] ? `@${usernames[userId]}` : "пользователя");

	const [busy, setBusy] = useState<string | null>(null);
	const [roundDialogOpen, setRoundDialogOpen] = useState(false);
	const [voteRound, setVoteRound] = useState<number | null>(null);
	const [chatOpen, setChatOpen] = useState(false);
	const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
	const isDesktop = useIsDesktop();

	const rounds = roundsQuery.data ?? [];
	const votes = votesQuery.data;
	const totalRounds = request?.numberOfRounds ?? 1;

	// Первый раунд без результата; пока раунды не загружены — неизвестен
	const nextRound = roundsQuery.isSuccess
		? (Array.from({ length: totalRounds }, (_, i) => i + 1).find((n) => !rounds.some((r) => r.roundNumber === n)) ??
			null)
		: null;

	// Раунд, в котором пользователь играл и ещё не голосовал
	const roundToVote =
		user && votes
			? (rounds.find(
					(r) =>
						r.status === "PENDING" &&
						r.players.some((p) => p.userId === user.id) &&
						!votes.some((v) => v.roundNumber === r.roundNumber && v.voterId === user.id),
				) ?? null)
			: null;

	const allRoundsConfirmed = rounds.length === totalRounds && rounds.every((r) => r.status === "CONFIRMED");

	// Заявку завершает core по событию из game-service (Kafka) — ждём смены статуса
	useEffect(() => {
		if (!id || !isActive || !allRoundsConfirmed) return;
		const timer = setInterval(
			() => queryClient.invalidateQueries({ queryKey: ["request", id], exact: true }),
			4000,
		);
		return () => clearInterval(timer);
	}, [id, isActive, allRoundsConfirmed, queryClient]);

	const run = useCallback(
		async (key: string, action: () => Promise<unknown>, success?: string) => {
			setBusy(key);
			try {
				await action();
				if (success) toast.success(success);
				await Promise.all([
					queryClient.invalidateQueries({ queryKey: ["request", id] }),
					queryClient.invalidateQueries({ queryKey: ["user-requests"] }),
				]);
				return true;
			} catch (err) {
				toast.error(errorMessage(err));
				return false;
			} finally {
				setBusy(null);
			}
		},
		[id, queryClient],
	);

	if (isLoading) return <RequestSkeleton />;

	if (error || !request) {
		const notFound = isApiStatus(error, 404) || isApiStatus(error, 400);
		return (
			<Card>
				<EmptyState
					icon={<SearchX />}
					title={notFound ? "Игра не найдена" : "Не удалось загрузить игру"}
					description={notFound ? "Возможно, её удалили или ссылка неверная." : errorMessage(error)}
					action={<Button onClick={() => navigate("/requests")}>К списку игр</Button>}
				/>
			</Card>
		);
	}

	const {
		title,
		sportName,
		description,
		eventDate,
		addressText,
		maxPlayers,
		participants,
		organizerId,
		registrationOpen,
		latitude,
		longitude,
	} = request;

	const acceptedIds = participants.filter((p) => p.status === "ACCEPTED").map((p) => p.userId);
	const pendingCount = participants.filter((p) => p.status === "PENDING").length;
	const minPlayers = sports?.find((s) => s.name === sportName)?.minPlayers ?? 2;
	// core считает места вместе с заявками, ждущими решения организатора
	const isFull = acceptedIds.length + pendingCount >= maxPlayers;
	const hasMap = latitude != null && longitude != null && !(latitude === 0 && longitude === 0);

	// chat-service: читают принятые участники, админы и модераторы; пишут участники и админы
	const isStaff = user?.role === "ADMIN" || user?.role === "MODERATOR";
	const chatCanRead = isPlayer || isStaff;
	const chatCanWrite = isPlayer || user?.role === "ADMIN";
	const chatLockedReason =
		myStatus === "PENDING"
			? "Чат откроется, когда организатор примет вашу заявку."
			: myStatus === "KICKED"
				? "Вы исключены из этой игры."
				: "Чат доступен участникам игры. Присоединитесь, чтобы общаться с командой.";
	const chatProps = {
		kind: "request" as const,
		targetId: request.id,
		title: "Чат игры",
		subtitle: chatCanRead ? `Участников: ${acceptedIds.length}` : "Только для участников",
		currentUserId: user?.id,
		canRead: chatCanRead,
		canWrite: chatCanWrite,
		lockedReason: chatLockedReason,
		readOnlyReason: "Модераторы читают чат, но не пишут в него.",
		names: usernames,
		emptyHint: "Сообщений пока нет. Договоритесь о времени сбора, форме или инвентаре.",
		onReport: (message: ChatMessage) =>
			setReportTarget({
				responderId: message.senderId,
				responderName: reportName(message.senderId),
				activityRequestId: request.id,
				message,
			}),
	};

	/* --------------------------- действия --------------------------- */

	const handleJoin = () =>
		run("join", () => api.post(`requests/${id}/join`), "Заявка отправлена — организатор скоро её рассмотрит");

	const handleLeave = async () => {
		const pending = myStatus === "PENDING";
		const ok = await confirm({
			title: pending ? "Отозвать заявку?" : "Покинуть игру?",
			description: pending
				? "Организатор больше не увидит вашу заявку."
				: "Вы освободите место. Вернуться можно, пока открыт набор.",
			confirmLabel: pending ? "Отозвать" : "Покинуть",
			destructive: true,
		});
		if (ok) run("leave", () => api.post(`requests/${id}/leave`), pending ? "Заявка отозвана" : "Вы покинули игру");
	};

	const handleStart = async () => {
		const ok = await confirm({
			title: "Начать игру?",
			description:
				pendingCount > 0
					? "Набор закроется, а необработанные заявки будут отклонены."
					: "Набор закроется, и вы сможете вносить результаты раундов.",
			confirmLabel: "Начать",
		});
		if (ok) run("start", () => api.post(`requests/${id}/start`), "Игра началась — удачи!");
	};

	const handleToggleRegistration = () =>
		run(
			"registration",
			() => api.post(`requests/${id}/registration/${registrationOpen ? "close" : "open"}`),
			registrationOpen ? "Набор закрыт" : "Набор снова открыт",
		);

	const handleCancel = async () => {
		const ok = await confirm({
			title: "Отменить игру?",
			description: "Все участники увидят, что игра отменена. Это действие нельзя отменить.",
			confirmLabel: "Отменить игру",
			cancelLabel: "Не отменять",
			destructive: true,
		});
		if (ok && (await run("cancel", () => api.post(`requests/${id}/cancel`), "Игра отменена"))) {
			navigate("/my-requests");
		}
	};

	const handleKick = async (userId: string) => {
		const ok = await confirm({
			title: `Исключить ${nameOf(userId)}?`,
			description: "Игрок не сможет снова присоединиться к этой игре.",
			confirmLabel: "Исключить",
			destructive: true,
		});
		if (ok) run(`kick:${userId}`, () => api.post(`requests/${id}/kick/${userId}`), "Игрок исключён");
	};

	const handleDecide = (joinRequest: PendingJoinRequest, accepted: boolean) =>
		run(
			`${accepted ? "accept" : "decline"}:${joinRequest.participantId}`,
			() => api.post(`requests/${id}/join-requests/${joinRequest.participantId}/decision`, { accepted }),
			accepted ? `${nameOf(joinRequest.userId)} в составе` : "Заявка отклонена",
		);

	const handleRecordRound = async (players: { userId: string; outcome: GameOutcome }[]) => {
		if (nextRound === null) return;
		const ok = await run(
			"round",
			() => api.post("results", { activityRequestId: id, roundNumber: nextRound, players }),
			"Результат записан — ждём подтверждения игроков",
		);
		if (ok) setRoundDialogOpen(false);
	};

	const handleVote = async (agreed: boolean) => {
		if (voteRound === null) return;
		const ok = await run(
			"vote",
			() => api.post("voting", { activityRequestId: id, roundNumber: voteRound, is_agreed: agreed }),
			agreed ? "Результат подтверждён" : "Результат оспорен — его рассмотрит администратор",
		);
		if (ok) setVoteRound(null);
	};

	/* ------------------------- панель действий ------------------------- */

	const renderActions = () => {
		if (status === "CANCELLED") {
			return (
				<Callout variant="destructive" icon={<XCircle />} title="Игра отменена">
					Организатор отменил эту игру.
				</Callout>
			);
		}

		if (status === "COMPLETED") {
			return (
				<Callout variant="success" icon={<Trophy />} title="Игра завершена">
					Все раунды подтверждены, рейтинг игроков обновлён.
				</Callout>
			);
		}

		if (status === "FROZEN") {
			return (
				<Callout variant="muted" icon={<Lock />} title="Игра заморожена">
					Действия с игрой временно недоступны.
				</Callout>
			);
		}

		if (status === "ACTIVE") {
			if (!isPlayer) {
				return (
					<Callout variant="warning" icon={<Play />} title="Игра идёт">
						Результаты появятся здесь, когда игроки их подтвердят.
					</Callout>
				);
			}
			const canRecord = isOrganizer && nextRound !== null;
			const hint = !roundsQuery.isSuccess
				? "Загружаем результаты…"
				: allRoundsConfirmed
					? "Все раунды подтверждены — игра вот-вот завершится."
					: rounds.some((r) => r.status === "DISPUTED")
						? "Результат оспорен — его рассмотрит администратор."
						: rounds.length === 0
							? isOrganizer
								? "Когда раунд закончится, внесите его результат."
								: "Организатор ещё не внёс результат."
							: rounds.some((r) => r.status === "PENDING")
								? "Ждём, пока все игроки подтвердят результат."
								: "Ждём результат следующего раунда.";
			return (
				<div className="space-y-3">
					{(canRecord || roundToVote) && (
						<div className="flex flex-wrap gap-2">
							{roundToVote && (
								<Button size="lg" onClick={() => setVoteRound(roundToVote.roundNumber)}>
									<CheckCircle2 />
									{totalRounds > 1 ? `Проверить результат раунда ${roundToVote.roundNumber}` : "Проверить результат"}
								</Button>
							)}
							{canRecord && (
								<Button
									size="lg"
									variant={roundToVote ? "secondary" : "default"}
									onClick={() => setRoundDialogOpen(true)}
									disabled={acceptedIds.length < 2}
								>
									<Flag />
									{totalRounds > 1 ? `Внести результат раунда ${nextRound}` : "Внести результат"}
								</Button>
							)}
						</div>
					)}
					<p className="flex items-center gap-2 text-sm text-muted-foreground">
						<Hourglass className="size-4 shrink-0" />
						{hint}
					</p>
				</div>
			);
		}

		// PLANNED
		if (isOrganizer) {
			const missing = Math.max(0, minPlayers - acceptedIds.length);
			return (
				<div className="space-y-3">
					<div className="flex flex-wrap gap-2">
						<Button size="lg" onClick={handleStart} disabled={missing > 0 || !!busy} loading={busy === "start"}>
							<Play />
							Начать игру
						</Button>
						<Button
							size="lg"
							variant="secondary"
							onClick={handleToggleRegistration}
							disabled={!!busy}
							loading={busy === "registration"}
						>
							{registrationOpen ? <Lock /> : <Unlock />}
							{registrationOpen ? "Закрыть набор" : "Открыть набор"}
						</Button>
						<Button
							size="lg"
							variant="destructive-outline"
							onClick={handleCancel}
							disabled={!!busy}
							loading={busy === "cancel"}
						>
							<XCircle />
							Отменить
						</Button>
					</div>
					<p className="flex items-center gap-2 text-sm text-muted-foreground">
						<Users className="size-4 shrink-0" />
						{missing > 0
							? `Для старта нужно ещё ${missing} ${plural(missing, ["игрок", "игрока", "игроков"])} (минимум ${minPlayers} для «${sportName}»).`
							: "Игроков достаточно — можно начинать."}
						{pendingCount > 0 && ` Заявок ждёт решения: ${pendingCount}.`}
					</p>
				</div>
			);
		}

		if (myStatus === "ACCEPTED") {
			return (
				<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
					<Callout variant="success" icon={<CheckCircle2 />} className="flex-1">
						Вы в составе. Ждём начала игры!
					</Callout>
					<Button variant="destructive-outline" onClick={handleLeave} loading={busy === "leave"}>
						<LogOut />
						Покинуть игру
					</Button>
				</div>
			);
		}

		if (myStatus === "PENDING") {
			return (
				<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
					<Callout variant="gold" icon={<Clock />} title="Заявка отправлена" className="flex-1">
						Организатор рассмотрит её в ближайшее время — страница обновится сама.
					</Callout>
					<Button variant="ghost" onClick={handleLeave} loading={busy === "leave"}>
						Отозвать заявку
					</Button>
				</div>
			);
		}

		if (myStatus === "KICKED") {
			return (
				<Callout variant="destructive" icon={<ShieldAlert />} title="Вы исключены">
					Организатор исключил вас из этой игры.
				</Callout>
			);
		}

		if (!registrationOpen) {
			return (
				<Callout variant="muted" icon={<Lock />} title="Набор закрыт">
					Организатор пока не принимает новых игроков.
				</Callout>
			);
		}

		return (
			<div className="flex flex-col gap-3 sm:flex-row sm:items-center">
				<Button size="xl" onClick={handleJoin} disabled={isFull || !!busy} loading={busy === "join"} className="sm:min-w-56">
					{isFull ? "Мест нет" : "Присоединиться"}
				</Button>
				<p className="text-sm text-muted-foreground">
					{isFull
						? "Все места заняты или зарезервированы заявками."
						: "Организатор подтвердит вашу заявку, и вы попадёте в чат игры."}
				</p>
			</div>
		);
	};

	/* ----------------------------- разметка ----------------------------- */

	const accepted = acceptedIds.length;
	const fillPercent = Math.min(100, (accepted / Math.max(1, maxPlayers)) * 100);
	const results = isCompleted ? (resultQuery.data ?? []) : rounds;
	const canGoBack = (window.history.state?.idx ?? 0) > 0;

	return (
		<div className="animate-fade-in-up">
			<button
				onClick={() => (canGoBack ? navigate(-1) : navigate("/requests"))}
				className="mb-4 inline-flex items-center gap-1.5 rounded-lg text-sm text-muted-foreground transition-colors hover:text-foreground"
			>
				<ArrowLeft className="size-4" />
				Назад
			</button>

			<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] xl:grid-cols-[minmax(0,1fr)_420px]">
				<div className="min-w-0 space-y-6">
					<Card className="relative overflow-hidden">
						<div className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-primary/10 blur-3xl" />
						<div className="relative p-5 sm:p-7">
							<div className="flex items-start gap-4">
								<SportIcon sport={sportName} size="lg" />
								<div className="min-w-0 flex-1">
									<div className="flex flex-wrap items-center gap-2">
										<span className="text-sm font-medium text-muted-foreground">{sportName}</span>
										<StatusBadge status={status} />
										{status === "PLANNED" && !registrationOpen && <Badge variant="secondary">Набор закрыт</Badge>}
									</div>
									<h1 className="mt-2 break-words font-display text-2xl font-semibold leading-tight sm:text-3xl">
										{title}
									</h1>
								</div>
							</div>

							<dl className="mt-6 grid gap-3 sm:grid-cols-2">
								<InfoTile icon={<CalendarDays />} label="Когда">
									{formatEventDate(eventDate)}
									<span className="block text-xs font-normal capitalize text-muted-foreground">
										{formatWeekday(eventDate)}
									</span>
								</InfoTile>
								<InfoTile icon={<MapPin />} label="Где">
									<span className="line-clamp-2">{addressText || "Адрес не указан"}</span>
									{hasMap && (
										<a href="#location" className="text-xs font-normal text-primary hover:underline">
											Показать на карте
										</a>
									)}
								</InfoTile>
								<InfoTile icon={<Users />} label="Игроки">
									{accepted} из {maxPlayers}
									<Progress value={fillPercent} className="mt-2 h-1.5" />
								</InfoTile>
								<InfoTile icon={<Repeat />} label="Формат">
									{totalRounds} {plural(totalRounds, ["раунд", "раунда", "раундов"])}
									<span className="block text-xs font-normal text-muted-foreground">
										минимум {minPlayers} {plural(minPlayers, ["игрок", "игрока", "игроков"])} для старта
									</span>
								</InfoTile>
							</dl>

							{description && (
								<p className="mt-6 whitespace-pre-line break-words text-[15px] leading-relaxed text-foreground/85">
									{description}
								</p>
							)}
						</div>
						<div className="relative border-t border-border/70 bg-secondary/30 p-5 sm:px-7">{renderActions()}</div>
					</Card>

					{!isDesktop && (
						<ChatLauncher
							requestId={request.id}
							canRead={chatCanRead}
							lockedReason={chatLockedReason}
							nameOf={(senderId) => (senderId === user?.id ? "Вы" : nameOf(senderId))}
							onOpen={() => setChatOpen(true)}
						/>
					)}

					{(isActive || isCompleted) && (
						<Card>
							<CardHeader className="pb-3">
								<CardTitle className="flex items-center gap-2">
									<Trophy className="size-5 text-primary" />
									{isCompleted ? "Итоги игры" : "Раунды"}
								</CardTitle>
							</CardHeader>
							<CardContent className="pt-0">
								{results.length > 0 ? (
									<RoundsList
										rounds={results}
										usernames={usernames}
										votes={isActive ? votes : undefined}
										currentUserId={user?.id}
									/>
								) : (
									<p className="py-4 text-center text-sm text-muted-foreground">
										{isCompleted ? "Итоги появятся через пару секунд…" : "Результатов пока нет."}
									</p>
								)}
							</CardContent>
						</Card>
					)}

					<ParticipantsCard
						participants={participants}
						maxPlayers={maxPlayers}
						usernames={usernames}
						currentUserId={user?.id}
						organizerId={organizerId}
						canManage={isOrganizer && status === "PLANNED"}
						joinRequests={joinRequestsQuery.data}
						busyKey={busy}
						onKick={handleKick}
						onDecide={handleDecide}
						extraActions={
							chatCanRead
								? [
										{
											label: "Пожаловаться",
											icon: <Flag />,
											destructive: true,
											onSelect: (userId) =>
												setReportTarget({
													responderId: userId,
													responderName: reportName(userId),
													activityRequestId: request.id,
												}),
										},
									]
								: []
						}
					/>

					<Card id="location" className="scroll-mt-24">
						<CardHeader className="flex-row items-start justify-between gap-3 space-y-0 pb-3">
							<div className="min-w-0">
								<CardTitle className="flex items-center gap-2">
									<MapPin className="size-5 text-primary" />
									Место
								</CardTitle>
								<p className="mt-1 text-sm text-muted-foreground">{addressText || "Адрес не указан"}</p>
							</div>
							{hasMap && (
								<Button asChild variant="secondary" size="sm" className="shrink-0">
									<a href={yandexMapsUrl(latitude, longitude)} target="_blank" rel="noreferrer">
										<ExternalLink />
										<span className="hidden sm:inline">Яндекс Карты</span>
									</a>
								</Button>
							)}
						</CardHeader>
						{hasMap && (
							<CardContent className="pt-0">
								<DisplayMap latitude={latitude} longitude={longitude} address={addressText} />
							</CardContent>
						)}
					</Card>
				</div>

				{isDesktop && (
					<div className="sticky top-24 h-[calc(100dvh-8rem)] min-h-[480px] self-start">
						<ChatPanel {...chatProps} className="h-full" />
					</div>
				)}
			</div>

			{!isDesktop && <ChatSheet {...chatProps} open={chatOpen} onOpenChange={setChatOpen} />}

			<RoundResultDialog
				open={roundDialogOpen}
				roundNumber={nextRound ?? 1}
				totalRounds={totalRounds}
				playerIds={acceptedIds}
				usernames={usernames}
				submitting={busy === "round"}
				onOpenChange={setRoundDialogOpen}
				onSubmit={handleRecordRound}
			/>

			<VoteDialog
				round={rounds.find((r) => r.roundNumber === voteRound) ?? null}
				totalRounds={totalRounds}
				usernames={usernames}
				currentUserId={user?.id}
				submitting={busy === "vote"}
				onClose={() => setVoteRound(null)}
				onVote={handleVote}
			/>

			<ReportDialog target={reportTarget} currentUserId={user?.id} onClose={() => setReportTarget(null)} />
		</div>
	);
}
