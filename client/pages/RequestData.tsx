import { useNavigate, useParams } from "react-router-dom";
import { useCallback, useEffect, useMemo, useState } from "react";
import HeaderMenu from "@/components/HeaderMenu";
import DisplayMap from "@/components/DisplayMap";
import { api, ApiError } from "@/lib/apiClient";
import {
	useRequestDetail,
	useGameResult,
	useRoundResults,
	useRoundVotes,
	type Participant,
	type VoteDto,
	RoundResultDetailsDto,
} from "@/hooks/useRequestDetail";
import { outcomeColor, outcomeLabel } from "@/lib/gameResults";
import { useUserNames } from "@/hooks/useUserNames";
import { useAuth } from "@/hooks/useAuth";
import { useQueryClient } from "@tanstack/react-query";
import { CornerWidgets } from "@/components/CornerWidgets";
import { MessageWidget } from "@/components/widgets/MessageWidget";
import { ReportWidget } from "@/components/widgets/ReportWidget";

/* ------------------------------------------------------------------ */
/*  Модалка ввода результата раунда                                    */
/* ------------------------------------------------------------------ */

interface RoundModalProps {
	isOpen: boolean;
	roundNumber: number;
	totalRounds: number;
	participants: Participant[];
	usernames: Record<string, string>;
	onClose: () => void;
	onSubmit: (winners: string[], losers: string[]) => void;
	isSubmitting: boolean;
}

const RoundModal: React.FC<RoundModalProps> = ({
	isOpen,
	roundNumber,
	totalRounds,
	participants,
	usernames,
	onClose,
	onSubmit,
	isSubmitting,
}) => {
	const [selected, setSelected] = useState<Record<string, "win" | "lose">>({});

	useEffect(() => {
		if (isOpen) setSelected({});
	}, [isOpen, roundNumber]);

	if (!isOpen) return null;

	const accepted = participants.filter((p) => p.status === "ACCEPTED");
	const winners = accepted
		.filter((p) => selected[p.userId] === "win")
		.map((p) => p.userId);
	const losers = accepted
		.filter((p) => selected[p.userId] === "lose")
		.map((p) => p.userId);

	const toggle = (userId: string, value: "win" | "lose") => {
		setSelected((prev) => {
			const next = { ...prev };
			if (next[userId] === value) delete next[userId];
			else next[userId] = value;
			return next;
		});
	};

	const canSubmit =
		!isSubmitting &&
		winners.length > 0 &&
		losers.length > 0 &&
		winners.length === losers.length;

	return (
		<div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
			<div className="bg-[#2a2a2a] p-8 rounded-[25px] w-full max-w-lg border border-white/20 shadow-2xl">
				<h2 className="text-white text-3xl font-light mb-2">
					{totalRounds > 1 ? `Результат раунда ${roundNumber}` : "Результат"}
				</h2>
				<p className="text-white/60 text-sm mb-6">
					Отметьте победителей и проигравших. Группы должны быть
					непустыми и равными по размеру.
				</p>

				<div className="max-h-[320px] overflow-y-auto mb-6 space-y-2 pr-2">
					{accepted.map((p) => {
						const mark = selected[p.userId];
						return (
							<div
								key={p.userId}
								className="flex items-center justify-between gap-2 p-3 rounded-xl bg-white/5"
							>
								<span className="text-white text-base truncate">
									{usernames[p.userId] ??
										`Игрок ${p.userId}`}
								</span>
								<div className="flex gap-2">
									<button
										type="button"
										onClick={() => toggle(p.userId, "win")}
										className={`px-3 py-1 rounded-lg text-sm border ${
											mark === "win"
												? "bg-green-600 border-green-400 text-white"
												: "border-white/30 text-white/70 hover:bg-white/10"
										}`}
									>
										Победа
									</button>
									<button
										type="button"
										onClick={() => toggle(p.userId, "lose")}
										className={`px-3 py-1 rounded-lg text-sm border ${
											mark === "lose"
												? "bg-red-700 border-red-400 text-white"
												: "border-white/30 text-white/70 hover:bg-white/10"
										}`}
									>
										Поражение
									</button>
								</div>
							</div>
						);
					})}
				</div>

				<div className="flex justify-between items-center text-white/60 text-sm mb-4">
					<span>Победителей: {winners.length}</span>
					<span>Проигравших: {losers.length}</span>
				</div>

				<div className="flex justify-end gap-4">
					<button
						type="button"
						onClick={onClose}
						disabled={isSubmitting}
						className="px-6 py-3 text-white/70 hover:text-white transition-colors text-lg"
					>
						Отмена
					</button>
					<button
						type="button"
						onClick={() => onSubmit(winners, losers)}
						disabled={!canSubmit}
						className={`px-8 py-3 rounded-2xl text-white font-semibold text-lg transition-all duration-300 ${
							!canSubmit
								? "bg-gray-500 cursor-not-allowed"
								: "bg-[#4182F9] shadow-lg hover:bg-[#3571e8]"
						}`}
					>
						{/* {isSubmitting ? "Отправка..." : "Записать раунд"} */}
						{isSubmitting ? "Отправка..." : "Записать результат"}
					</button>
				</div>
			</div>
		</div>
	);
};

const statusLabel = (status: RoundResultDetailsDto["status"]) =>
	status === "CONFIRMED"
		? "Подтверждён"
		: status === "DISPUTED"
			? "Оспорен"
			: "Ожидает подтверждения";

/* ------------------------------------------------------------------ */
/*  Голосование за результат раунда                                    */
/* ------------------------------------------------------------------ */

interface VoteModalProps {
	round: RoundResultDetailsDto | null;
	totalRounds: number;
	usernames: Record<string, string>;
	onClose: () => void;
	onVote: (agreed: boolean) => void;
	isSubmitting: boolean;
}

const VoteModal: React.FC<VoteModalProps> = ({
	round,
	totalRounds,
	usernames,
	onClose,
	onVote,
	isSubmitting,
}) => {
	if (!round) return null;

	const voteButtonClass = (colors: string) =>
		`px-6 py-3 rounded-2xl text-white font-semibold text-lg transition-all duration-300 ${
			isSubmitting ? "bg-gray-500 cursor-not-allowed" : `${colors} shadow-lg`
		}`;

	return (
		<div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
			<div className="bg-[#2a2a2a] p-8 rounded-[25px] w-full max-w-lg border border-white/20 shadow-2xl">
				<h2 className="text-white text-3xl font-light mb-2">
					{totalRounds > 1 ? `Результат раунда ${round.roundNumber}` : "Результат"}
				</h2>
				<p className="text-white/60 text-sm mb-6">
					Организатор записал результат. Подтвердите его, если всё верно, или
					оспорьте. Игра завершится, когда игроки подтвердят все раунды.
				</p>

				<div className="max-h-[320px] overflow-y-auto mb-6 space-y-2 pr-2">
					{round.players.map((p) => (
						<div
							key={p.userId}
							className="flex items-center justify-between gap-2 p-3 rounded-xl bg-white/5"
						>
							<span className="text-white text-base truncate">
								{usernames[p.userId] ?? `Игрок ${p.userId.slice(0, 8)}`}
							</span>
							<span className={`text-sm ${outcomeColor(p.outcome)}`}>
								{outcomeLabel(p.outcome)}
							</span>
						</div>
					))}
				</div>

				<div className="flex justify-end gap-4">
					<button
						type="button"
						onClick={onClose}
						disabled={isSubmitting}
						className="px-6 py-3 text-white/70 hover:text-white transition-colors text-lg"
					>
						Отмена
					</button>
					<button
						type="button"
						onClick={() => onVote(false)}
						disabled={isSubmitting}
						className={voteButtonClass("bg-[#7D3030] hover:bg-[#994040]")}
					>
						Оспорить
					</button>
					<button
						type="button"
						onClick={() => onVote(true)}
						disabled={isSubmitting}
						className={voteButtonClass("bg-[#4182F9] hover:bg-[#3571e8]")}
					>
						{isSubmitting ? "Отправка..." : "Подтвердить"}
					</button>
				</div>
			</div>
		</div>
	);
};

export const GameResultBlock: React.FC<{
	results: RoundResultDetailsDto[];
	usernames: Record<string, string>;
	// голоса показываем только у идущей игры
	votes?: VoteDto[];
}> = ({ results, usernames, votes }) => {
	const name = (id: string) => usernames[id] ?? `Игрок ${id.slice(0, 8)}`;

	// Голос игрока за результат раунда: ✓ — подтверждён, ✗ — оспорен
	const voteMark = (roundNumber: number, userId: string) => {
		const vote = votes?.find(
			(v) => v.roundNumber === roundNumber && v.voterId === userId,
		);
		if (!vote) return null;
		return vote.is_agreed ? (
			<span className="ml-2 text-green-400" title="Результат подтверждён">✓</span>
		) : (
			<span className="ml-2 text-red-400" title="Результат оспорен">✗</span>
		);
	};

	if (results.length === 0) {
		return (
			<div className="mb-8 text-white/60 text-center">
				Результат игры ещё не готов, обновите страницу чуть позже.
			</div>
		);
	}

	return (
		<div className="mb-8">
			<h3 className="text-3xl font-semibold mb-4 text-white">
				Результаты по раундам
			</h3>

			<div className="space-y-6">
				{results.map((round) => (
					<div
						key={round.id}
						className="rounded-2xl border border-white/20 p-4"
					>
						<div className="flex flex-wrap items-center justify-between gap-2 mb-3">
							<h4 className="text-xl font-semibold text-white">
								Раунд {round.roundNumber}
							</h4>
							<span
								className={`text-sm ${
									round.status === "CONFIRMED"
										? "text-green-400"
										: round.status === "DISPUTED"
											? "text-red-400"
											: "text-yellow-300"
								}`}
							>
								{statusLabel(round.status)}
							</span>
						</div>

						<div className="text-white/50 text-xs mb-3">
							Записано: {new Date(round.createdAt).toLocaleString()}
						</div>

						{votes && round.status === "PENDING" && (
							<div className="text-white/70 text-sm mb-3">
								Проголосовали:{" "}
								{votes.filter((v) => v.roundNumber === round.roundNumber).length}{" "}
								из {(round.players ?? []).length}
							</div>
						)}

						<div className="space-y-2">
							{(round.players ?? []).map((p) => {
								const sign =
									p.ratingChange == null
										? ""
										: p.ratingChange >= 0
											? "+"
											: "";
								return (
									<div
										key={p.userId}
										className="flex justify-between border border-white/30 rounded-2xl p-3 text-white"
									>
										<span className="truncate">
											{name(p.userId)}
											{voteMark(round.roundNumber, p.userId)}
										</span>
										<span className={outcomeColor(p.outcome)}>
											{outcomeLabel(p.outcome)}
											{/* до подтверждения раунда рейтинг не пересчитан (там 0) */}
											{round.status === "CONFIRMED" && p.ratingChange != null && (
												<>
													{" "}
													({sign}
													{p.ratingChange})
												</>
											)}
										</span>
									</div>
								);
							})}

							{(round.players ?? []).length === 0 && (
								<p className="text-white/50 text-sm">
									Нет данных об игроках этого раунда.
								</p>
							)}
						</div>
					</div>
				))}
			</div>
		</div>
	);
};

/* ------------------------------------------------------------------ */
/*  Страница                                                            */
/* ------------------------------------------------------------------ */

export default function RequestData() {
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const { user } = useAuth();
	const { id } = useParams<{ id: string }>();

	const {
		data: requestData,
		isLoading,
		error: loadError,
	} = useRequestDetail(id);

	const isCompleted = requestData?.status === "COMPLETED";
	const { data: gameResults = [] } = useGameResult(id, isCompleted);

	const [actionLoading, setActionLoading] = useState(false);
	const [actionError, setActionError] = useState<string | null>(null);

	// Модалка раунда
	const [modalOpen, setModalOpen] = useState(false);
	const [roundSubmitting, setRoundSubmitting] = useState(false);

	// Модалка голосования: номер раунда, за который голосуем
	const [voteRound, setVoteRound] = useState<number | null>(null);
	const [voteSubmitting, setVoteSubmitting] = useState(false);

	const isOrganizer =
		!!requestData && !!user && user.id === requestData.organizerId;
	// Администратор может писать в чат любой заявки
	const isAdmin = user?.role === "ADMIN";

	const isParticipant = useMemo(() => {
		if (!requestData || !user) return false;
		return requestData.participants.some((p) => p.userId === user.id);
	}, [requestData, user]);

	// Результаты раундов и голосование идущей игры (game-service)
	const isActive = requestData?.status === "ACTIVE";
	const totalRounds = requestData?.numberOfRounds ?? 1;
	const roundsQuery = useRoundResults(id, isActive);
	const rounds = roundsQuery.data ?? [];
	const votesQuery = useRoundVotes(id, isActive && (isOrganizer || isParticipant));
	const votes = votesQuery.data;

	// Первый раунд без результата; пока раунды не загружены — неизвестен
	const nextRound = roundsQuery.isSuccess
		? (Array.from({ length: totalRounds }, (_, i) => i + 1).find(
				(n) => !rounds.some((r) => r.roundNumber === n),
			) ?? null)
		: null;

	// Раунд, в котором пользователь играл и ещё не голосовал
	const roundToVote =
		user && votes
			? (rounds.find(
					(r) =>
						r.status === "PENDING" &&
						r.players.some((p) => p.userId === user.id) &&
						!votes.some(
							(v) => v.roundNumber === r.roundNumber && v.voterId === user.id,
						),
				) ?? null)
			: null;

	const allRoundsConfirmed =
		rounds.length === totalRounds &&
		rounds.every((r) => r.status === "CONFIRMED");

	// Заявку завершает core по событию из game-service (Kafka) — ждём смены статуса
	useEffect(() => {
		if (!id || !isActive || !allRoundsConfirmed) return;
		const timer = setInterval(
			() =>
				queryClient.invalidateQueries({ queryKey: ["request", id], exact: true }),
			5000,
		);
		return () => clearInterval(timer);
	}, [id, isActive, allRoundsConfirmed, queryClient]);

	const participantIds = useMemo(
		() => requestData?.participants.map((p) => p.userId) ?? [],
		[requestData],
	);
	const { data: usernames = {} } = useUserNames(participantIds);

	const refetchAll = useCallback(() => {
		if (!id) return;
		queryClient.invalidateQueries({ queryKey: ["request", id] });
		queryClient.invalidateQueries({ queryKey: ["request", id, "result"] });
	}, [id, queryClient]);

	const performAction = useCallback(
		async (endpoint: string, body: unknown = null) => {
			if (!id) return;
			setActionLoading(true);
			setActionError(null);
			try {
				await api.post(`requests/${id}/${endpoint}`, body ?? undefined);

				if (endpoint === "cancel") {
					navigate("/requests");
					return;
				}

				await refetchAll();
			} catch (err) {
				console.error("Action error:", err);
				const message =
					err instanceof ApiError
						? err.body?.message ?? err.message
						: "Произошла ошибка при выполнении действия";
				setActionError(message);
			} finally {
				setActionLoading(false);
			}
		},
		[id, navigate, refetchAll],
	);

	const handleJoin = () => performAction("join");
	const handleLeave = () => performAction("leave");
	const handleStart = () => performAction("start");
	const handleCloseRegistration = () =>
		performAction("registration/close");
	const handleOpenRegistration = () =>
		performAction("registration/open");

	const handleCancel = () => {
		if (window.confirm("Вы действительно хотите отменить заявку?")) {
			performAction("cancel");
		}
	};

	const handleKick = (userId: string) => {
		if (window.confirm("Исключить игрока?")) {
			performAction(`kick/${userId}`);
		}
	};

	// Записать результат следующего раунда без результата
	const handleRecordRound = useCallback(
		async (winners: string[], losers: string[]) => {
			if (!id || nextRound === null) return;
			setRoundSubmitting(true);
			setActionError(null);
			try {
				await api.post("results", {
					activityRequestId: id,
					roundNumber: nextRound,
					players: [
						...winners.map((userId) => ({ userId, outcome: "WIN" })),
						...losers.map((userId) => ({ userId, outcome: "LOSS" })),
					],
				});
				setModalOpen(false);
				await refetchAll();
			} catch (err) {
				console.error("Record round error:", err);
				const message =
					err instanceof ApiError
						? err.body?.message ?? err.message
						: "Не удалось записать результат раунда";
				setActionError(message);
			} finally {
				setRoundSubmitting(false);
			}
		},
		[id, nextRound, refetchAll],
	);

	// Голос игрока за результат раунда из модалки голосования
	const handleVote = useCallback(
		async (agreed: boolean) => {
			if (!id || !user || voteRound === null) return;
			setVoteSubmitting(true);
			setActionError(null);
			try {
				await api.post("voting", {
					activityRequestId: id,
					roundNumber: voteRound,
					is_agreed: agreed,
				});
			} catch (err) {
				console.error("Vote error:", err);
				const message =
					err instanceof ApiError
						? err.body?.message ?? err.message
						: "Не удалось отправить голос";
				setActionError(message);
			} finally {
				setVoteRound(null);
				setVoteSubmitting(false);
				// голоса и статусы раундов перечитываем с сервера
				await refetchAll();
			}
		},
		[id, user, voteRound, refetchAll],
	);

	const showMap = !!(requestData?.latitude && requestData?.longitude);

	/* -------------------------------------------------------------- */
	/*  Ранние возвраты                                               */
	/* -------------------------------------------------------------- */

	if (isLoading) {
		return (
			<div className="min-h-screen bg-gradient-to-b from-black to-[#493D02] flex items-center justify-center">
				<p className="text-white text-2xl">Загрузка данных...</p>
			</div>
		);
	}

	if (loadError || !requestData) {
		return (
			<div className="min-h-screen bg-gradient-to-b from-black to-[#493D02] p-8">
				<div className="bg-red-900/50 p-6 rounded-xl text-white text-center">
					<p className="text-2xl font-bold mb-4">Ошибка</p>
					<p>
						{loadError instanceof Error
							? loadError.message
							: "Заявка не найдена."}
					</p>
					<button
						onClick={() => navigate("/profile")}
						className="mt-4 px-4 py-2 bg-red-600 rounded-lg hover:bg-red-700"
					>
						Вернуться
					</button>
				</div>
			</div>
		);
	}

	const {
		id: requestId,
		title,
		sportName,
		description,
		eventDate,
		addressText,
		currentPlayers,
		maxPlayers,
		participants,
		organizerId,
		status,
		registrationOpen,
	} = requestData;

	/* -------------------------------------------------------------- */
	/*  Кнопки                                                         */
	/* -------------------------------------------------------------- */

	// Идущая игра: организатор вносит результаты раундов, игроки голосуют за них.
	// Игра завершается сама, когда все раунды подтверждены.
	const renderActiveActions = () => {
		const isPlayer = participants.some(
			(p) => p.userId === user?.id && p.status === "ACCEPTED",
		);
		if (!isOrganizer && !isPlayer) return null;

		const canRecord = isOrganizer && nextRound !== null;
		const acceptedCount = participants.filter((p) => p.status === "ACCEPTED").length;

		if (!canRecord && !roundToVote) {
			const hint = !roundsQuery.isSuccess
				? "Загрузка результатов..."
				: allRoundsConfirmed
					? "Все раунды подтверждены, игра скоро завершится"
					: rounds.some((r) => r.status === "DISPUTED")
						? "Результат оспорен, его рассмотрит администратор"
						: rounds.length === 0
							? "Организатор ещё не внёс результат"
							: rounds.some((r) => r.status === "PENDING")
								? "Ожидаем голоса игроков"
								: "Ожидаем результат следующего раунда";
			return (
				<div className="rounded-[25px] px-4 py-6 w-full text-center text-white/70 text-[20px] bg-[#2a2a2a]">
					{hint}
				</div>
			);
		}

		return (
			<>
				{canRecord && (
					<button
						onClick={() => setModalOpen(true)}
						disabled={actionLoading || roundSubmitting || acceptedCount < 2}
						className={`rounded-[25px] px-4 py-6 mb-6 w-full text-white text-[25px] font-normal shadow-[0_8px_4px_0_rgba(0,0,0,0.50)] transition-colors ${
							actionLoading || roundSubmitting || acceptedCount < 2
								? "bg-gray-500 cursor-not-allowed"
								: "bg-[#4182F9] hover:bg-[#3571e8]"
						}`}
					>
						{roundSubmitting
							? "Отправка..."
							: totalRounds > 1
								? `Ввести результат раунда ${nextRound}`
								: "Ввести результат"}
					</button>
				)}

				{roundToVote && (
					<button
						onClick={() => setVoteRound(roundToVote.roundNumber)}
						disabled={voteSubmitting}
						className={`rounded-[25px] px-4 py-6 mb-6 w-full text-white text-[25px] font-normal shadow-[0_8px_4px_0_rgba(0,0,0,0.50)] transition-colors ${
							voteSubmitting
								? "bg-gray-500 cursor-not-allowed"
								: "bg-green-700 hover:bg-green-800"
						}`}
					>
						{totalRounds > 1
							? `Подтвердить результат раунда ${roundToVote.roundNumber}`
							: "Подтвердить результат"}
					</button>
				)}
			</>
		);
	};

	const renderActionButtons = () => {
		const isFull = currentPlayers >= maxPlayers;

		if (status === "COMPLETED" || status === "CANCELLED") {
			return (
				<button
					onClick={() => navigate("/profile")}
					className="rounded-[25px] bg-[#1D2C4D] shadow-[0_8px_4px_0_rgba(0,0,0,0.50)] px-4 py-7 hover:bg-[#2a3d5e] transition-colors w-full"
				>
					<span className="text-white text-[25px] font-normal">
						Вернуться в профиль
					</span>
				</button>
			);
		}

		if (status === "ACTIVE") {
			return renderActiveActions();
		}

		if (isOrganizer) {
			if (status === "PLANNED") {
				return (
					<>
						<button
							onClick={handleStart}
							disabled={actionLoading || currentPlayers < 2}
							className={`rounded-[25px] px-4 py-6 mb-6 w-full text-white text-[25px] font-normal shadow-[0_8px_4px_0_rgba(0,0,0,0.50)] transition-colors ${
								actionLoading || currentPlayers < 2
									? "bg-gray-500 cursor-not-allowed"
									: "bg-[#304A7D] hover:bg-[#3d5a94]"
							}`}
						>
							{actionLoading ? "Загрузка..." : "Начать игру"}
						</button>

						{registrationOpen ? (
							<button
								onClick={handleCloseRegistration}
								disabled={actionLoading}
								className="rounded-[25px] px-4 py-6 w-full text-white text-[25px] font-normal shadow-[0_8px_4px_0_rgba(0,0,0,0.50)] transition-colors bg-[#4A4A4A] hover:bg-[#5c5c5c] mb-6"
							>
								{actionLoading
									? "Загрузка..."
									: "Закрыть регистрацию"}
							</button>
						) : (
							<button
								onClick={handleOpenRegistration}
								disabled={actionLoading}
								className="rounded-[25px] px-4 py-6 w-full text-white text-[25px] font-normal shadow-[0_8px_4px_0_rgba(0,0,0,0.50)] transition-colors bg-[#4A4A7D] hover:bg-[#5c5c94] mb-6"
							>
								{actionLoading
									? "Загрузка..."
									: "Открыть регистрацию"}
							</button>
						)}

						<button
							onClick={handleCancel}
							disabled={actionLoading}
							className={`rounded-[25px] px-4 py-6 w-full text-white text-[25px] font-normal shadow-[0_8px_4px_0_rgba(0,0,0,0.50)] transition-colors ${
								actionLoading
									? "bg-gray-500 cursor-not-allowed"
									: "bg-[#7D3030] hover:bg-[#994040]"
							}`}
						>
							{actionLoading ? "Загрузка..." : "Отменить заявку"}
						</button>
					</>
				);
			}

		}

		if (isParticipant && status === "PLANNED") {
			return (
				<button
					onClick={handleLeave}
					disabled={actionLoading}
					className={`rounded-[25px] px-4 py-6 w-full text-white text-[25px] font-normal shadow-[0_8px_4px_0_rgba(0,0,0,0.50)] transition-colors ${
						actionLoading
							? "bg-gray-500 cursor-not-allowed"
							: "bg-[#7D3030] hover:bg-[#994040]"
					}`}
				>
					{actionLoading ? "Загрузка..." : "Покинуть игру"}
				</button>
			);
		}

		if (!isOrganizer && !isParticipant && status === "PLANNED") {
			if (!registrationOpen) {
				return (
					<div className="rounded-[25px] px-4 py-6 w-full text-center text-white/70 text-[20px] bg-[#2a2a2a]">
						Регистрация закрыта
					</div>
				);
			}
			return (
				<button
					onClick={handleJoin}
					disabled={actionLoading || isFull}
					className={`rounded-[25px] px-4 py-6 mb-6 w-full text-white text-[25px] font-normal shadow-[0_8px_4px_0_rgba(0,0,0,0.50)] transition-colors ${
						actionLoading || isFull
							? "bg-gray-500 cursor-not-allowed"
							: "bg-[#304A7D] hover:bg-[#3d5a94]"
					}`}
				>
					{actionLoading
						? "Загрузка..."
						: isFull
							? "Нет свободных мест"
							: "Подать запрос на вступление"}
				</button>
			);
		}

		return null;
	};

	/* -------------------------------------------------------------- */
	/*  Статус                                                        */
	/* -------------------------------------------------------------- */

	const renderStatusMessage = () => {
		if (status === "COMPLETED") {
			return (
				<div className="p-4 rounded-xl border mb-6 bg-gray-900/50 border-gray-600">
					<p className="text-white text-[34px] font-bold leading-tight mb-2">
						Игра завершена
					</p>
					<p className="text-white/80 text-xl">Статус: {status}</p>
				</div>
			);
		}
		if (status === "CANCELLED") {
			return (
				<div className="p-4 rounded-xl bg-red-900/50 border border-red-600 mb-6">
					<p className="text-white text-[34px] font-light leading-tight">
						Заявка <span className="font-bold">отменена</span>.
					</p>
				</div>
			);
		}
		if (status === "ACTIVE") {
			return (
				<div className="p-4 rounded-xl bg-yellow-900/50 border border-yellow-600 mb-6">
					<p className="text-white text-[34px] font-light leading-tight">
						Игра <span className="font-bold">активна</span>.
					</p>
				</div>
			);
		}
		return (
			<div className="mt-[100px]">
				<p className="text-white text-[34px] font-light leading-tight">
					Заявка в статусе <span className="font-bold">{status}</span>.
				</p>
			</div>
		);
	};

	/* -------------------------------------------------------------- */
	/*  Участник                                                       */
	/* -------------------------------------------------------------- */

	const renderParticipant = (player: Participant, isCreator: boolean) => {
		const isCurrentUser = user?.id === player.userId;

		let gradientFrom = "#1D2C4D";
		let gradientTo = "#304A7D";

		if (isCreator) {
			gradientFrom = "#493D02";
			gradientTo = "#7D5C05";
		} else if (isCurrentUser) {
			gradientFrom = "#304A7D";
			gradientTo = "#4182F9";
		}

		const dimmed =
			player.status === "KICKED" || player.status === "LEFT";

		return (
			<div
				key={player.userId}
				className={`rounded-[25px] border-[1.5px] border-black p-3 flex items-center gap-3 relative ${
					dimmed ? "opacity-40" : ""
				}`}
				style={{
					background: `linear-gradient(90deg, ${gradientFrom} 0%, ${gradientTo} 100%)`,
				}}
			>
				<div className="flex items-center justify-center flex-1 min-w-0">
					<p className="text-white text-[12px] font-bold text-center leading-tight truncate px-1">
						{usernames[player.userId] ??
							`Игрок ${player.userId.slice(0, 8)}`}
					</p>
				</div>

				{isCreator && (
					<span
						className="text-yellow-300 text-lg absolute top-1 right-2"
						title="Организатор"
					>
						★
					</span>
				)}

				{isOrganizer &&
					!isCurrentUser &&
					!isCreator &&
					status === "PLANNED" &&
					player.status === "ACCEPTED" && (
						<button
							onClick={(e) => {
								e.stopPropagation();
								handleKick(player.userId);
							}}
							className="w-5 h-5 bg-red-600 rounded-full text-white text-xs flex items-center justify-center absolute top-1 right-1 hover:bg-red-800 transition-colors"
							title="Исключить"
							disabled={actionLoading}
						>
							&times;
						</button>
					)}
			</div>
		);
	};

	const creator = participants.find((p) => p.userId === organizerId);

	/* -------------------------------------------------------------- */
	/*  Разметка                                                       */
	/* -------------------------------------------------------------- */

	return (
		<div className="min-h-screen bg-gradient-to-b from-black to-[#493D02] overflow-y-auto">
			<div className="flex-1 p-7 overflow-y-auto">
				<HeaderMenu />
				<div className="px-7 py-9">
					{actionLoading && (
						<div className="fixed top-0 left-0 right-0 p-3 bg-blue-500 text-white text-center z-50">
							Выполняется действие...
						</div>
					)}
					{actionError && (
						<div className="fixed top-0 left-0 right-0 p-3 bg-red-600 text-white text-center z-50">
							Ошибка: {actionError}
						</div>
					)}

					<div className="relative">
						<div className="rounded-[10px] bg-[#797777]/50 px-9 py-12 min-h-[1064px]">
							<div className="flex gap-8">
								<div className="flex-1">
									<div className="border-[0.5px] border-white rounded-[50px] p-8 mb-8 relative">
										<h1 className="text-white text-[50px] font-light text-center mb-8">
											Заявка {title}
										</h1>

										<div className="mb-6">
											<h2 className="text-white text-[30px] font-light mb-2">
												{sportName}
											</h2>
										</div>

										<div className="mb-6">
											<p className="text-white text-[17px] font-light leading-relaxed">
												Описание игры:
												<br />
												{description || "Описание отсутствует."}
											</p>
										</div>

										<div className="flex gap-3 justify-end mb-6 flex-wrap">
											<div className="border border-white rounded-[50px] px-4 py-2">
												<span className="text-white text-base font-light">
													{new Date(eventDate).toLocaleString()}
												</span>
											</div>
											<div className="border border-white rounded-[50px] px-4 py-2">
												<span className="text-white text-[15px] font-light">
													Игроков: {currentPlayers}/{maxPlayers}
												</span>
											</div>
										</div>

										<div className="relative">
											<div className="grid grid-cols-4 gap-x-[18px] gap-y-3 mb-8 max-h-[260px] overflow-y-auto pr-4">
												{creator && renderParticipant(creator, true)}
												{participants
													.filter(
														(p) => p.userId !== creator?.userId,
													)
													.map((p) =>
														renderParticipant(p, false),
													)}
											</div>
										</div>
									</div>

									{status === "COMPLETED" && (
										<GameResultBlock results={gameResults} usernames={usernames} />
									)}

									{status === "ACTIVE" && rounds.length > 0 && (
										<GameResultBlock
											results={rounds}
											usernames={usernames}
											votes={votes}
										/>
									)}

									<div className="my-8">
										<h3 className="text-3xl font-semibold mb-4 text-white">
											Местоположение
										</h3>
										<div className="rounded-[40px] shadow-lg overflow-hidden">
											{showMap ? (
												<DisplayMap
													latitude={requestData.latitude}
													longitude={requestData.longitude}
													address={addressText}
													height="400px"
												/>
											) : (
												<p className="p-8 bg-[#DDD]/50 text-center">
													Данные о местоположении загружаются
													или отсутствуют.
												</p>
											)}
										</div>
									</div>
								</div>

								<div className="w-[412px] flex flex-col">
									{renderStatusMessage()}

									<div className="flex flex-col gap-6">
										{renderActionButtons()}
									</div>

									{status !== "COMPLETED" &&
										status !== "CANCELLED" && (
											<button
												onClick={() => navigate("/profile")}
												className="rounded-[25px] bg-[#1D2C4D] shadow-[0_8px_4px_0_rgba(0,0,0,0.50)] px-4 py-7 mt-6 hover:bg-[#2a3d5e] transition-colors"
											>
												<span className="text-white text-[25px] font-normal">
													Вернуться в профиль
												</span>
											</button>
										)}
								</div>
							</div>
						</div>
					</div>
				</div>
			</div>

			<RoundModal
				isOpen={modalOpen}
				roundNumber={nextRound ?? 1}
				totalRounds={totalRounds}
				participants={participants}
				usernames={usernames}
				onClose={() => setModalOpen(false)}
				onSubmit={handleRecordRound}
				isSubmitting={roundSubmitting}
			/>

			<VoteModal
				round={rounds.find((r) => r.roundNumber === voteRound) ?? null}
				totalRounds={totalRounds}
				usernames={usernames}
				onClose={() => setVoteRound(null)}
				onVote={handleVote}
				isSubmitting={voteSubmitting}
			/>

			{!isLoading && requestData && (
				<CornerWidgets>
					{/* Сообщение в заявку — участникам, организатору и администратору */}
					{(isOrganizer || isParticipant || isAdmin) && (
						<MessageWidget
							targetId={requestData.id}
							mode="activity-request"
							label="Написать в заявку"
						/>
					)}

					{/* Жалоба на организатора — если это не сам текущий пользователь */}
					{!isOrganizer && requestData.organizerId && (
						<ReportWidget
							responderId={requestData.organizerId}
							activityRequestId={requestData.id}
						/>
					)}
				</CornerWidgets>
			)}
		</div>
	);
}