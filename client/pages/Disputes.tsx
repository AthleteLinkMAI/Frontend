import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import HeaderMenu from "@/components/HeaderMenu";
import { useAuth } from "@/hooks/useAuth";
import { useUserNames } from "@/hooks/useUserNames";
import {
	DISPUTES_QUERY_KEY,
	resolveDispute,
	useDisputedRounds,
	type DisputedRoundDto,
} from "@/hooks/useDisputes";
import { ApiError } from "@/lib/apiClient";
import { outcomeColor, outcomeLabel } from "@/lib/gameResults";

/* ------------------------------------------------------------------ */
/*  Споры по результатам раундов — раздел администратора               */
/* ------------------------------------------------------------------ */

export default function Disputes() {
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const { user } = useAuth();
	const isAdmin = user?.role === "ADMIN";

	const { data: disputes = [], isLoading, error } = useDisputedRounds(isAdmin);
	const [busyRound, setBusyRound] = useState<string | null>(null);
	const [actionError, setActionError] = useState<string | null>(null);

	const userIds = useMemo(
		() => [
			...new Set(
				disputes.flatMap((d) => [
					...d.round.players.map((p) => p.userId),
					...(d.organizerId ? [d.organizerId] : []),
				]),
			),
		],
		[disputes],
	);
	const { data: usernames = {} } = useUserNames(userIds);
	const name = (id: string) => usernames[id] ?? `Игрок ${id.slice(0, 8)}`;

	const handleResolve = async (dispute: DisputedRoundDto, confirmed: boolean) => {
		const question = confirmed
			? "Засчитать записанный результат? Рейтинг игроков будет пересчитан."
			: "Аннулировать результат? Организатор внесёт его заново.";
		if (!window.confirm(question)) return;

		setBusyRound(dispute.round.id);
		setActionError(null);
		try {
			await resolveDispute(dispute.round.id, confirmed);
			await queryClient.invalidateQueries({ queryKey: DISPUTES_QUERY_KEY });
		} catch (err) {
			setActionError(
				err instanceof ApiError
					? err.body?.message ?? err.message
					: "Не удалось применить решение",
			);
		} finally {
			setBusyRound(null);
		}
	};

	const renderDispute = (dispute: DisputedRoundDto) => {
		const { round, votes, organizerId } = dispute;
		const busy = busyRound === round.id;
		const agreed = votes.filter((v) => v.is_agreed).length;

		return (
			<div key={round.id} className="rounded-2xl border border-white/20 p-4">
				<div className="flex flex-wrap items-center justify-between gap-2 mb-3">
					<h4 className="text-xl font-semibold text-white">
						Раунд {round.roundNumber}
					</h4>
					<span className="text-sm text-red-400">Оспорен</span>
				</div>

				<div className="text-white/50 text-xs mb-3">
					Записано: {new Date(round.createdAt).toLocaleString()}
					{organizerId && <> · Организатор: {name(organizerId)}</>}
				</div>

				<div className="text-white/70 text-sm mb-3">
					Голоса: за — {agreed}, против — {votes.length - agreed}
				</div>

				<div className="space-y-2 mb-4">
					{round.players.map((p) => {
						const vote = votes.find((v) => v.voterId === p.userId);
						return (
							<div
								key={p.userId}
								className="flex justify-between border border-white/30 rounded-2xl p-3 text-white"
							>
								<span className="truncate">
									{name(p.userId)}
									{vote &&
										(vote.is_agreed ? (
											<span className="ml-2 text-green-400" title="Результат подтверждён">
												✓
											</span>
										) : (
											<span className="ml-2 text-red-400" title="Результат оспорен">
												✗
											</span>
										))}
								</span>
								<span className={outcomeColor(p.outcome)}>{outcomeLabel(p.outcome)}</span>
							</div>
						);
					})}
				</div>

				<div className="flex flex-wrap justify-end gap-4">
					<button
						type="button"
						onClick={() => navigate(`/requests/${round.activityRequestId}`)}
						className="px-6 py-3 text-white/70 hover:text-white transition-colors text-lg"
					>
						Открыть заявку
					</button>
					<button
						type="button"
						onClick={() => handleResolve(dispute, false)}
						disabled={busy}
						className={`px-6 py-3 rounded-2xl text-white font-semibold text-lg transition-all duration-300 ${
							busy ? "bg-gray-500 cursor-not-allowed" : "bg-[#7D3030] hover:bg-[#994040] shadow-lg"
						}`}
					>
						Аннулировать
					</button>
					<button
						type="button"
						onClick={() => handleResolve(dispute, true)}
						disabled={busy}
						className={`px-6 py-3 rounded-2xl text-white font-semibold text-lg transition-all duration-300 ${
							busy ? "bg-gray-500 cursor-not-allowed" : "bg-green-700 hover:bg-green-800 shadow-lg"
						}`}
					>
						{busy ? "Сохранение..." : "Засчитать результат"}
					</button>
				</div>
			</div>
		);
	};

	return (
		<div className="min-h-screen bg-gradient-to-b from-black to-[#493D02] overflow-y-auto">
			<div className="flex-1 p-7">
				<HeaderMenu />

				{actionError && (
					<div className="fixed top-0 left-0 right-0 p-3 bg-red-600 text-white text-center z-50">
						Ошибка: {actionError}
					</div>
				)}

				<div className="rounded-[10px] bg-[#797777]/50 p-8 min-h-[918px]">
					<h1 className="text-white text-[50px] font-light mb-2">Споры по результатам</h1>
					<p className="text-white/70 text-[17px] font-light mb-8">
						Раунды, где голоса разделились: «за» и «против» отличаются не больше чем
						на один голос. Засчитайте записанный результат или аннулируйте его — тогда
						организатор внесёт результат заново.
					</p>

					{!isAdmin ? (
						<p className="text-white/70 text-xl">Раздел доступен только администраторам.</p>
					) : isLoading ? (
						<p className="text-white text-2xl">Загрузка...</p>
					) : error ? (
						<p className="text-red-400 text-xl">Не удалось загрузить споры.</p>
					) : disputes.length === 0 ? (
						<p className="text-white/70 text-xl">Споров нет.</p>
					) : (
						<div className="space-y-6">{disputes.map(renderDispute)}</div>
					)}
				</div>
			</div>
		</div>
	);
}
