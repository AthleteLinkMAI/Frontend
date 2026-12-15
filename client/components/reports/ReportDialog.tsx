import { useEffect, useMemo, useState } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertTriangle, Flag, MessageSquareOff, ShieldAlert, Swords } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SportIcon } from "@/components/common/badges";
import { Spinner } from "@/components/common/Spinner";
import type { ChatMessage } from "@/hooks/useChat";
import { normalize, type UserRequestItem } from "@/hooks/useUserRequests";
import { api } from "@/lib/apiClient";
import { errorMessage } from "@/lib/errors";
import { formatDateTime, formatEventDate } from "@/lib/format";
import { cn } from "@/lib/utils";

export type Violation = "OFFENCE" | "FRAUD";

export const VIOLATIONS: Record<Violation, { label: string; hint: string }> = {
	OFFENCE: { label: "Оскорбление", hint: "Грубость, угрозы, травля" },
	FRAUD: { label: "Мошенничество", hint: "Обман, вымогательство, спам" },
};

export interface ReportTarget {
	responderId: string;
	responderName: string;
	// игра, в чате которой искать сообщение; без неё ищем общие игры
	activityRequestId?: string;
	message?: ChatMessage;
}

interface ReportDialogProps {
	target: ReportTarget | null;
	currentUserId?: string;
	onClose: () => void;
}

const MAX_DESCRIPTION = 512;

async function loadUserGames(userId: string): Promise<UserRequestItem[]> {
	const all: UserRequestItem[] = [];
	for (let page = 0; page < 5; page++) {
		const data = normalize(await api.get(`requests/users/${userId}?page=${page}&forOrganizer=false`));
		all.push(...data.content);
		if (page + 1 >= data.page.totalPages) break;
	}
	return all;
}

// Игры, где были оба пользователя: жалоба привязана к сообщению в чате игры
function useSharedGames(myId: string | undefined, theirId: string | undefined, enabled: boolean) {
	return useQuery({
		queryKey: ["shared-games", myId, theirId],
		queryFn: async () => {
			const [mine, theirs] = await Promise.all([loadUserGames(myId!), loadUserGames(theirId!)]);
			const theirIds = new Set(theirs.map((r) => r.id));
			return mine.filter((r) => theirIds.has(r.id));
		},
		enabled: enabled && !!myId && !!theirId,
		staleTime: 60_000,
	});
}

interface MessagesPage {
	messages: ChatMessage[];
	cursor: string | null;
}

function useRequestChatHistory(requestId: string | undefined, enabled: boolean) {
	return useInfiniteQuery({
		queryKey: ["report-chat", requestId],
		initialPageParam: null as string | null,
		queryFn: ({ pageParam }) =>
			api.get<MessagesPage>(
				`message/activity-request/${requestId}?size=100${pageParam ? `&cursor=${pageParam}` : ""}`,
			),
		getNextPageParam: (last) => last.cursor ?? undefined,
		enabled: enabled && !!requestId,
		retry: false,
		staleTime: 10_000,
	});
}

export function ReportDialog({ target, currentUserId, onClose }: ReportDialogProps) {
	const open = !!target;
	const [requestId, setRequestId] = useState<string | undefined>();
	const [messageId, setMessageId] = useState<string | undefined>();
	const [violation, setViolation] = useState<Violation | undefined>();
	const [description, setDescription] = useState("");
	const [sending, setSending] = useState(false);

	useEffect(() => {
		if (!target) return;
		setRequestId(target.activityRequestId);
		setMessageId(target.message?.id);
		setViolation(undefined);
		setDescription("");
	}, [target]);

	const needGame = open && !target?.activityRequestId;
	const needMessage = open && !target?.message;

	const shared = useSharedGames(currentUserId, target?.responderId, needGame);
	const history = useRequestChatHistory(requestId, needMessage && !!requestId);

	// единственная общая игра — выбираем сразу
	useEffect(() => {
		if (needGame && !requestId && shared.data?.length === 1) setRequestId(shared.data[0].id);
	}, [needGame, requestId, shared.data]);

	const theirMessages = useMemo(
		() =>
			(history.data?.pages.flatMap((p) => p.messages) ?? []).filter((m) => m.senderId === target?.responderId),
		[history.data, target?.responderId],
	);

	const selectedMessage = target?.message ?? theirMessages.find((m) => m.id === messageId);
	const canSubmit = !!requestId && !!selectedMessage && !!violation && description.trim().length > 0 && !sending;

	const submit = async () => {
		if (!canSubmit || !target) return;
		setSending(true);
		try {
			await api.post("report", {
				responderId: target.responderId,
				activityRequestId: requestId,
				messageId: selectedMessage.id,
				violation,
				description: description.trim(),
			});
			toast.success("Жалоба отправлена — модераторы её рассмотрят");
			onClose();
		} catch (err) {
			toast.error(errorMessage(err, "Не удалось отправить жалобу"));
		} finally {
			setSending(false);
		}
	};

	const renderGamePicker = () => {
		if (!needGame) return null;
		if (shared.isLoading) {
			return (
				<div className="flex items-center gap-2 text-sm text-muted-foreground">
					<Spinner className="size-4" /> Ищем общие игры…
				</div>
			);
		}
		if (shared.isError) {
			return <p className="text-sm text-destructive">{errorMessage(shared.error)}</p>;
		}
		if (!shared.data?.length) {
			return (
				<div className="flex items-start gap-3 rounded-xl border border-border bg-secondary/40 p-3.5 text-sm text-muted-foreground">
					<Swords className="mt-0.5 size-4 shrink-0" />
					<p>
						У вас нет общих игр с этим пользователем. Пожаловаться можно на сообщение, которое он написал в чате общей
						игры.
					</p>
				</div>
			);
		}
		return (
			<div className="space-y-2">
				<Label>Игра, в чате которой было нарушение</Label>
				<div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
					{shared.data.map((game) => (
						<button
							key={game.id}
							type="button"
							role="radio"
							aria-checked={requestId === game.id}
							onClick={() => {
								setRequestId(game.id);
								setMessageId(undefined);
							}}
							className={cn(
								"flex w-full items-center gap-3 rounded-xl border p-2.5 text-left transition-colors",
								requestId === game.id
									? "border-primary/60 bg-primary/10"
									: "border-border bg-background/40 hover:border-foreground/20",
							)}
						>
							<SportIcon sport={game.sportName} size="sm" />
							<span className="min-w-0 flex-1">
								<span className="block truncate text-sm font-medium">{game.title}</span>
								<span className="block text-xs text-muted-foreground">{formatEventDate(game.eventDate)}</span>
							</span>
						</button>
					))}
				</div>
			</div>
		);
	};

	const renderMessagePicker = () => {
		if (target?.message) {
			return (
				<div className="space-y-2">
					<Label>Сообщение</Label>
					<blockquote className="rounded-xl border-l-4 border-destructive/70 bg-secondary/60 px-3.5 py-2.5 text-sm">
						<p className="whitespace-pre-wrap break-words">{target.message.message}</p>
						<footer className="mt-1 text-xs text-muted-foreground">{formatDateTime(target.message.createdAt)}</footer>
					</blockquote>
				</div>
			);
		}
		if (!requestId) return null;
		if (history.isLoading) {
			return (
				<div className="flex items-center gap-2 text-sm text-muted-foreground">
					<Spinner className="size-4" /> Загружаем сообщения…
				</div>
			);
		}
		if (history.isError) {
			return (
				<div className="flex items-start gap-3 rounded-xl border border-border bg-secondary/40 p-3.5 text-sm text-muted-foreground">
					<AlertTriangle className="mt-0.5 size-4 shrink-0" />
					<p>{errorMessage(history.error)}</p>
				</div>
			);
		}
		if (theirMessages.length === 0 && !history.hasNextPage) {
			return (
				<div className="flex items-start gap-3 rounded-xl border border-border bg-secondary/40 p-3.5 text-sm text-muted-foreground">
					<MessageSquareOff className="mt-0.5 size-4 shrink-0" />
					<p>
						В чате этой игры нет сообщений от {target?.responderName}. Жалоба отправляется на конкретное сообщение.
					</p>
				</div>
			);
		}
		return (
			<div className="space-y-2">
				<Label>Сообщение, на которое жалуетесь</Label>
				<div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
					{theirMessages.map((m) => (
						<button
							key={m.id}
							type="button"
							role="radio"
							aria-checked={messageId === m.id}
							onClick={() => setMessageId(m.id)}
							className={cn(
								"w-full rounded-xl border px-3 py-2 text-left text-sm transition-colors",
								messageId === m.id
									? "border-destructive/60 bg-destructive/10"
									: "border-border bg-background/40 hover:border-foreground/20",
							)}
						>
							<span className="line-clamp-3 whitespace-pre-wrap break-words">{m.message}</span>
							<span className="mt-0.5 block text-xs text-muted-foreground">{formatDateTime(m.createdAt)}</span>
						</button>
					))}
					{history.hasNextPage && (
						<Button
							variant="ghost"
							size="sm"
							className="w-full"
							loading={history.isFetchingNextPage}
							onClick={() => history.fetchNextPage()}
						>
							Искать в более ранних сообщениях
						</Button>
					)}
				</div>
			</div>
		);
	};

	return (
		<Dialog open={open} onOpenChange={(next) => !next && onClose()}>
			<DialogContent className="sm:max-w-lg">
				<DialogHeader>
					<DialogTitle className="flex items-center gap-2">
						<ShieldAlert className="size-5 text-destructive" />
						Жалоба на {target?.responderName}
					</DialogTitle>
					<DialogDescription>
						Модераторы увидят сообщение и ваше описание. Жалобы на ложные нарушения тоже рассматриваются.
					</DialogDescription>
				</DialogHeader>

				<div className="space-y-5">
					{renderGamePicker()}
					{renderMessagePicker()}

					{selectedMessage && (
						<>
							<div className="space-y-2">
								<Label>Что случилось</Label>
								<div role="radiogroup" className="grid grid-cols-2 gap-2">
									{(Object.keys(VIOLATIONS) as Violation[]).map((v) => (
										<button
											key={v}
											type="button"
											role="radio"
											aria-checked={violation === v}
											onClick={() => setViolation(v)}
											className={cn(
												"rounded-xl border p-3 text-left transition-colors",
												violation === v
													? "border-destructive/60 bg-destructive/10"
													: "border-border bg-background/40 hover:border-foreground/20",
											)}
										>
											<span className="block text-sm font-semibold">{VIOLATIONS[v].label}</span>
											<span className="block text-xs text-muted-foreground">{VIOLATIONS[v].hint}</span>
										</button>
									))}
								</div>
							</div>

							<div className="space-y-2">
								<Label htmlFor="report-description">Подробности</Label>
								<Textarea
									id="report-description"
									value={description}
									maxLength={MAX_DESCRIPTION}
									onChange={(e) => setDescription(e.target.value)}
									placeholder="Опишите, что произошло"
								/>
								<p className="text-right text-[11px] text-muted-foreground tabular-nums">
									{description.length}/{MAX_DESCRIPTION}
								</p>
							</div>
						</>
					)}
				</div>

				<DialogFooter>
					<Button variant="ghost" onClick={onClose} disabled={sending}>
						Отмена
					</Button>
					<Button variant="destructive" disabled={!canSubmit} loading={sending} onClick={submit}>
						<Flag />
						Отправить жалобу
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
