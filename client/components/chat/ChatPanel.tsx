import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, ArrowDown, Clock, Flag, Lock, MessagesSquare, RotateCw, SendHorizontal, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/common/Spinner";
import { UserAvatar } from "@/components/common/UserAvatar";
import { MAX_MESSAGE_LENGTH, useChat, type ChatKind, type ChatMessage } from "@/hooks/useChat";
import { useUserNames } from "@/hooks/useUserNames";
import { errorMessage, isApiStatus } from "@/lib/errors";
import { formatDay, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";

const GROUP_GAP_MS = 5 * 60_000;

interface ChatPanelProps {
	kind: ChatKind;
	targetId: string;
	title: string;
	subtitle?: string;
	currentUserId?: string;
	canRead: boolean;
	canWrite: boolean;
	lockedReason?: ReactNode;
	readOnlyReason?: ReactNode;
	names?: Record<string, string>;
	emptyHint?: string;
	onReport?: (message: ChatMessage) => void;
	headerAction?: ReactNode;
	className?: string;
}

interface Row {
	key: string;
	senderId: string;
	text: string;
	createdAt: string;
	mine: boolean;
	message?: ChatMessage;
	localId?: string;
	state?: "sending" | "failed";
	error?: string;
}

export function ChatPanel({
	kind,
	targetId,
	title,
	subtitle,
	currentUserId,
	canRead,
	canWrite,
	lockedReason,
	readOnlyReason,
	names = {},
	emptyHint = "Сообщений пока нет. Напишите первым!",
	onReport,
	headerAction,
	className,
}: ChatPanelProps) {
	const chat = useChat(kind, targetId, canRead);
	const { messages, outgoing } = chat;

	const unknownSenders = useMemo(
		() => Array.from(new Set(messages.map((m) => m.senderId))).filter((id) => !names[id]),
		[messages, names],
	);
	const { data: fetchedNames = {} } = useUserNames(unknownSenders);
	const nameOf = (id: string) => names[id] ?? fetchedNames[id] ?? "Пользователь";

	const rows: Row[] = useMemo(
		() => [
			...messages.map((m) => ({
				key: m.id,
				senderId: m.senderId,
				text: m.message,
				createdAt: m.createdAt,
				mine: m.senderId === currentUserId,
				message: m,
			})),
			...outgoing.map((m) => ({
				key: m.localId,
				senderId: currentUserId ?? "",
				text: m.message,
				createdAt: m.createdAt,
				mine: true,
				localId: m.localId,
				state: m.state,
				error: m.error,
			})),
		],
		[messages, outgoing, currentUserId],
	);

	/* ---------------------------- прокрутка ---------------------------- */

	const scrollRef = useRef<HTMLDivElement>(null);
	const atBottom = useRef(true);
	const restore = useRef<{ height: number; top: number } | null>(null);
	const edges = useRef<{ first?: string; last?: string; count: number }>({ count: 0 });
	const [unseen, setUnseen] = useState(0);

	const scrollToBottom = (smooth: boolean) => {
		const el = scrollRef.current;
		if (!el) return;
		el.scrollTo({ top: el.scrollHeight, behavior: smooth ? "smooth" : "auto" });
		setUnseen(0);
	};

	useLayoutEffect(() => {
		const el = scrollRef.current;
		if (!el) return;
		const first = rows[0]?.key;
		const last = rows[rows.length - 1]?.key;
		const prev = edges.current;
		edges.current = { first, last, count: rows.length };

		if (restore.current && first !== prev.first) {
			// догрузили историю сверху — сохраняем видимую позицию
			el.scrollTop = el.scrollHeight - restore.current.height + restore.current.top;
			restore.current = null;
			return;
		}
		if (last === prev.last) return;
		if (prev.count === 0) {
			el.scrollTop = el.scrollHeight;
			return;
		}
		const lastRow = rows[rows.length - 1];
		if (atBottom.current || lastRow?.mine) {
			scrollToBottom(true);
		} else {
			setUnseen((n) => n + Math.max(1, rows.length - prev.count));
		}
	}, [rows]);

	const onScroll = () => {
		const el = scrollRef.current;
		if (!el) return;
		atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
		if (atBottom.current && unseen) setUnseen(0);
		if (el.scrollTop < 80 && chat.hasOlder && !chat.loadingOlder) {
			restore.current = { height: el.scrollHeight, top: el.scrollTop };
			chat.loadOlder();
		}
	};

	/* ----------------------------- ввод ----------------------------- */

	const [text, setText] = useState("");
	const inputRef = useRef<HTMLTextAreaElement>(null);

	useEffect(() => {
		const el = inputRef.current;
		if (!el) return;
		el.style.height = "auto";
		el.style.height = `${Math.min(el.scrollHeight, 144)}px`;
	}, [text]);

	const submit = () => {
		if (chat.send(text)) {
			setText("");
			atBottom.current = true;
			inputRef.current?.focus();
		}
	};

	const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
		if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
		// на телефонах Enter — перенос строки, отправка кнопкой
		if (window.matchMedia("(pointer: coarse)").matches) return;
		e.preventDefault();
		submit();
	};

	/* ---------------------------- разметка ---------------------------- */

	const renderBody = () => {
		if (!canRead) {
			return (
				<div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
					<span className="flex size-12 items-center justify-center rounded-2xl border border-border bg-secondary text-muted-foreground">
						<Lock className="size-5" />
					</span>
					<p className="max-w-xs text-sm text-muted-foreground">{lockedReason}</p>
				</div>
			);
		}
		if (chat.isLoading) {
			return (
				<div className="space-y-3 p-1">
					<Skeleton className="h-10 w-2/3 rounded-2xl" />
					<Skeleton className="ml-auto h-10 w-1/2 rounded-2xl" />
					<Skeleton className="h-16 w-3/4 rounded-2xl" />
				</div>
			);
		}
		// Участника добавляют в чат асинхронно — сразу после создания игры или принятия доступ может ещё не появиться
		if (chat.error && rows.length === 0 && kind === "request" && isApiStatus(chat.error, 403)) {
			return (
				<div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
					<Spinner className="size-6" />
					<p className="max-w-xs text-sm text-foreground/90">Подключаем вас к чату игры…</p>
					<p className="max-w-xs text-xs text-muted-foreground">
						Обычно это занимает пару секунд после создания игры или принятия в неё.
					</p>
				</div>
			);
		}
		if (chat.error && rows.length === 0) {
			return (
				<div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
					<AlertCircle className="size-6 text-muted-foreground" />
					<p className="max-w-xs text-sm text-muted-foreground">{errorMessage(chat.error)}</p>
					<p className="text-xs text-muted-foreground/70">Попробуем ещё раз через несколько секунд</p>
				</div>
			);
		}
		if (rows.length === 0) {
			return (
				<div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
					<span className="flex size-12 items-center justify-center rounded-2xl border border-primary/20 bg-primary/10 text-primary">
						<MessagesSquare className="size-5" />
					</span>
					<p className="max-w-xs text-sm text-muted-foreground">{emptyHint}</p>
				</div>
			);
		}

		return (
			<>
				<div className="flex justify-center pb-2">
					{chat.loadingOlder ? (
						<Spinner className="size-4" />
					) : chat.hasOlder ? (
						<button
							onClick={() => {
								const el = scrollRef.current;
								if (el) restore.current = { height: el.scrollHeight, top: el.scrollTop };
								chat.loadOlder();
							}}
							className="rounded-full px-3 py-1 text-xs text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
						>
							Показать более ранние
						</button>
					) : (
						<span className="text-xs text-muted-foreground/70">Начало переписки</span>
					)}
				</div>
				{rows.map((row, i) => {
					const prev = rows[i - 1];
					const next = rows[i + 1];
					const newDay = !prev || formatDay(prev.createdAt) !== formatDay(row.createdAt);
					const startsGroup =
						newDay ||
						prev.senderId !== row.senderId ||
						new Date(row.createdAt).getTime() - new Date(prev.createdAt).getTime() > GROUP_GAP_MS;
					const endsGroup =
						!next ||
						next.senderId !== row.senderId ||
						formatDay(next.createdAt) !== formatDay(row.createdAt) ||
						new Date(next.createdAt).getTime() - new Date(row.createdAt).getTime() > GROUP_GAP_MS;

					return (
						<Fragment key={row.key}>
							{newDay && (
								<div className="sticky top-0 z-10 my-3 flex justify-center">
									<span className="rounded-full border border-border/70 bg-popover/90 px-3 py-0.5 text-[11px] font-medium text-muted-foreground backdrop-blur">
										{formatDay(row.createdAt)}
									</span>
								</div>
							)}
							<div className={cn("flex items-end gap-2", row.mine ? "justify-end" : "justify-start", startsGroup ? "mt-3" : "mt-1")}>
								{!row.mine && (
									<div className="w-8 shrink-0">
										{endsGroup && (
											<Link to={`/user/${row.senderId}`} aria-label={nameOf(row.senderId)}>
												<UserAvatar seed={row.senderId} name={nameOf(row.senderId)} size="sm" />
											</Link>
										)}
									</div>
								)}
								<div className={cn("group/msg flex max-w-[82%] flex-col", row.mine ? "items-end" : "items-start")}>
									{!row.mine && startsGroup && (
										<Link
											to={`/user/${row.senderId}`}
											className="mb-1 px-1 text-xs font-semibold text-primary/90 hover:text-primary"
										>
											{nameOf(row.senderId)}
										</Link>
									)}
									<div className={cn("flex items-center gap-1", row.mine && "flex-row-reverse")}>
										<div
											className={cn(
												"min-w-0 rounded-2xl px-3.5 py-2 text-[14px] leading-snug shadow-sm",
												row.mine
													? "rounded-br-md bg-primary text-primary-foreground"
													: "rounded-bl-md border border-border/60 bg-secondary text-foreground",
												row.state === "sending" && "opacity-70",
												row.state === "failed" && "bg-destructive/15 text-foreground ring-1 ring-destructive/50",
											)}
										>
											<div className="flex flex-wrap items-end gap-x-2">
												<p className="min-w-0 whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{row.text}</p>
												<span
													className={cn(
														"ml-auto flex select-none items-center gap-1 pt-0.5 text-[10px] tabular-nums",
														row.mine && !row.state ? "text-primary-foreground/60" : "text-muted-foreground",
													)}
												>
													{row.state === "sending" && <Clock className="size-3" />}
													{formatTime(row.createdAt)}
												</span>
											</div>
										</div>
										{onReport && row.message && !row.mine && (
											<button
												onClick={() => onReport(row.message!)}
												aria-label="Пожаловаться на сообщение"
												title="Пожаловаться"
												className="rounded-lg p-1.5 text-muted-foreground opacity-0 transition-opacity hover:bg-secondary hover:text-destructive focus-visible:opacity-100 group-hover/msg:opacity-100 [@media(hover:none)]:opacity-60"
											>
												<Flag className="size-3.5" />
											</button>
										)}
									</div>
									{row.state === "failed" && row.localId && (
										<div className="mt-1 flex items-center gap-2 text-[11px] text-destructive">
											<span>{row.error ?? "Не отправлено"}</span>
											<button
												onClick={() => chat.retry(row.localId!)}
												className="inline-flex items-center gap-1 font-semibold hover:underline"
											>
												<RotateCw className="size-3" />
												Повторить
											</button>
											<button
												onClick={() => chat.discard(row.localId!)}
												aria-label="Удалить"
												className="text-muted-foreground hover:text-foreground"
											>
												<Trash2 className="size-3" />
											</button>
										</div>
									)}
								</div>
							</div>
						</Fragment>
					);
				})}
			</>
		);
	};

	const live = canRead && !chat.error;

	return (
		<section className={cn("surface flex min-h-0 flex-col overflow-hidden", className)} aria-label={title}>
			<header className="flex items-center gap-3 border-b border-border/70 px-4 py-3">
				<span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
					<MessagesSquare className="size-[18px]" />
				</span>
				<div className="min-w-0 flex-1">
					<p className="truncate text-sm font-semibold">{title}</p>
					{subtitle && (
						<p className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
							{live && (
								<span className="relative flex size-1.5">
									<span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60" />
									<span className="relative inline-flex size-1.5 rounded-full bg-success" />
								</span>
							)}
							{subtitle}
						</p>
					)}
				</div>
				{headerAction}
			</header>

			<div className="relative min-h-0 flex-1">
				<div ref={scrollRef} onScroll={onScroll} className="h-full overflow-y-auto overscroll-contain px-3 py-3 sm:px-4">
					{renderBody()}
				</div>
				{unseen > 0 && (
					<button
						onClick={() => scrollToBottom(true)}
						className="absolute bottom-3 left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground shadow-lg animate-fade-in-up"
					>
						<ArrowDown className="size-3.5" />
						Новые сообщения: {unseen}
					</button>
				)}
			</div>

			{canRead &&
				(canWrite ? (
					<form
						className="border-t border-border/70 p-3"
						onSubmit={(e) => {
							e.preventDefault();
							submit();
						}}
					>
						<div className="flex items-end gap-2 rounded-2xl border border-input bg-background/60 p-1.5 transition-colors focus-within:border-primary/60 focus-within:ring-4 focus-within:ring-primary/15">
							<textarea
								ref={inputRef}
								rows={1}
								value={text}
								maxLength={MAX_MESSAGE_LENGTH}
								onChange={(e) => setText(e.target.value)}
								onKeyDown={onKeyDown}
								placeholder="Сообщение…"
								aria-label="Текст сообщения"
								className="max-h-36 min-h-[40px] flex-1 resize-none bg-transparent px-2.5 py-2 text-sm leading-snug outline-none placeholder:text-muted-foreground"
							/>
							<Button type="submit" size="icon" disabled={!text.trim()} aria-label="Отправить">
								<SendHorizontal />
							</Button>
						</div>
						<div className="mt-1.5 flex justify-between px-1 text-[11px] text-muted-foreground">
							<span className="hidden sm:inline">Enter — отправить, Shift + Enter — новая строка</span>
							{text.length > MAX_MESSAGE_LENGTH - 112 && (
								<span className={cn("ml-auto tabular-nums", text.length >= MAX_MESSAGE_LENGTH && "text-destructive")}>
									{text.length}/{MAX_MESSAGE_LENGTH}
								</span>
							)}
						</div>
					</form>
				) : (
					readOnlyReason && (
						<p className="border-t border-border/70 px-4 py-3 text-center text-xs text-muted-foreground">{readOnlyReason}</p>
					)
				))}
		</section>
	);
}
