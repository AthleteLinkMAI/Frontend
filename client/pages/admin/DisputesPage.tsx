import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, ExternalLink, PartyPopper, Scale, X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useConfirm } from "@/components/common/ConfirmProvider";
import { EmptyState } from "@/components/common/EmptyState";
import { PageHeader } from "@/components/common/PageHeader";
import { UserAvatar } from "@/components/common/UserAvatar";
import { DISPUTES_QUERY_KEY, resolveDispute, useDisputedRounds, type DisputedRoundDto } from "@/hooks/useDisputes";
import { useUserNames } from "@/hooks/useUserNames";
import { errorMessage } from "@/lib/errors";
import { formatDateTime } from "@/lib/format";
import { outcomeLabel, outcomeVariant } from "@/lib/gameResults";

export default function DisputesPage() {
	const queryClient = useQueryClient();
	const confirm = useConfirm();
	const { data: disputes = [], isLoading, error } = useDisputedRounds(true);
	const [busy, setBusy] = useState<string | null>(null);

	const userIds = useMemo(
		() =>
			Array.from(
				new Set(disputes.flatMap((d) => [...d.round.players.map((p) => p.userId), ...(d.organizerId ? [d.organizerId] : [])])),
			),
		[disputes],
	);
	const { data: usernames = {} } = useUserNames(userIds);
	const nameOf = (id: string) => (usernames[id] ? `@${usernames[id]}` : "игрок");

	const resolve = async (dispute: DisputedRoundDto, confirmed: boolean) => {
		const ok = await confirm({
			title: confirmed ? "Засчитать результат?" : "Аннулировать результат?",
			description: confirmed
				? "Результат раунда станет окончательным, рейтинг игроков пересчитается."
				: "Раунд будет удалён — организатор внесёт результат заново.",
			confirmLabel: confirmed ? "Засчитать" : "Аннулировать",
			destructive: !confirmed,
		});
		if (!ok) return;
		setBusy(dispute.round.id);
		try {
			await resolveDispute(dispute.round.id, confirmed);
			toast.success(confirmed ? "Результат засчитан" : "Результат аннулирован");
			await queryClient.invalidateQueries({ queryKey: DISPUTES_QUERY_KEY });
		} catch (err) {
			toast.error(errorMessage(err, "Не удалось применить решение"));
		} finally {
			setBusy(null);
		}
	};

	return (
		<div className="animate-fade-in-up">
			<PageHeader
				eyebrow="Админ-панель"
				title="Споры по результатам"
				description="Раунды, результат которых игроки не смогли подтвердить. Проверьте голоса и примите решение."
			/>

			{isLoading ? (
				<div className="space-y-4">
					<Skeleton className="h-56 rounded-2xl" />
					<Skeleton className="h-56 rounded-2xl" />
				</div>
			) : error ? (
				<Card>
					<EmptyState icon={<Scale />} title="Не удалось загрузить споры" description={errorMessage(error)} />
				</Card>
			) : disputes.length === 0 ? (
				<Card>
					<EmptyState
						icon={<PartyPopper />}
						title="Споров нет"
						description="Все результаты подтверждены игроками. Новые споры появятся здесь автоматически."
					/>
				</Card>
			) : (
				<div className="space-y-4">
					{disputes.map((dispute) => {
						const { round, votes, organizerId } = dispute;
						const agreed = votes.filter((v) => v.is_agreed).length;
						const disagreed = votes.length - agreed;
						return (
							<Card key={round.id} className="p-5 sm:p-6">
								<div className="flex flex-wrap items-start justify-between gap-3">
									<div>
										<div className="flex items-center gap-2">
											<h2 className="font-display text-lg font-semibold">Раунд {round.roundNumber}</h2>
											<Badge variant="destructive">Оспорен</Badge>
										</div>
										<p className="mt-1 text-sm text-muted-foreground">
											Записан {formatDateTime(round.createdAt)}
											{organizerId && <> · организатор {nameOf(organizerId)}</>}
										</p>
									</div>
									<Button asChild variant="secondary" size="sm">
										<Link to={`/requests/${round.activityRequestId}`}>
											<ExternalLink />
											Открыть игру
										</Link>
									</Button>
								</div>

								<div className="mt-4 flex gap-2 text-sm">
									<span className="inline-flex items-center gap-1.5 rounded-lg bg-success/15 px-2.5 py-1 text-success">
										<Check className="size-4" /> Согласны: {agreed}
									</span>
									<span className="inline-flex items-center gap-1.5 rounded-lg bg-destructive/15 px-2.5 py-1 text-destructive">
										<X className="size-4" /> Против: {disagreed}
									</span>
								</div>

								<ul className="mt-4 divide-y divide-border/60 rounded-xl border border-border/70 bg-background/40 px-3">
									{round.players.map((p) => {
										const vote = votes.find((v) => v.voterId === p.userId);
										return (
											<li key={p.userId} className="flex items-center gap-3 py-2.5">
												<UserAvatar seed={p.userId} name={usernames[p.userId]} size="sm" />
												<Link to={`/user/${p.userId}`} className="min-w-0 flex-1 truncate text-sm hover:text-primary">
													{nameOf(p.userId)}
												</Link>
												<span className="text-xs text-muted-foreground">
													{vote ? (vote.is_agreed ? "согласен" : "против") : "не голосовал"}
												</span>
												<Badge variant={outcomeVariant(p.outcome)}>{outcomeLabel(p.outcome)}</Badge>
											</li>
										);
									})}
								</ul>

								<div className="mt-5 flex flex-wrap justify-end gap-2">
									<Button
										variant="destructive-outline"
										onClick={() => resolve(dispute, false)}
										disabled={!!busy}
										loading={busy === round.id}
									>
										<X />
										Аннулировать
									</Button>
									<Button variant="success" onClick={() => resolve(dispute, true)} disabled={!!busy}>
										<Check />
										Засчитать
									</Button>
								</div>
							</Card>
						);
					})}
				</div>
			)}
		</div>
	);
}
