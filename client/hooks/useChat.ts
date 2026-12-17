import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { api } from "@/lib/apiClient";
import { errorMessage, isApiStatus } from "@/lib/errors";

export type ChatKind = "request" | "private";

export interface ChatMessage {
	id: string;
	senderId: string;
	message: string;
	createdAt: string;
}

// Сообщение, которое ещё не подтвердил сервер
export interface OutgoingMessage {
	localId: string;
	message: string;
	createdAt: string;
	state: "sending" | "failed";
	error?: string;
}

interface MessagesPage {
	messages: ChatMessage[];
	// id самого старого сообщения страницы, если есть более ранние; иначе null
	cursor: string | null;
}

export const MAX_MESSAGE_LENGTH = 512;
const PAGE_SIZE = 30;

const byTime = (a: ChatMessage, b: ChatMessage) =>
	a.createdAt === b.createdAt ? a.id.localeCompare(b.id) : new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();

const pathFor = (kind: ChatKind, targetId: string) =>
	kind === "request" ? `message/activity-request/${targetId}` : `message/private/${targetId}`;

const latestPage = (kind: ChatKind, targetId: string) =>
	api.get<MessagesPage>(`${pathFor(kind, targetId)}?size=${PAGE_SIZE}`);

// Последнее сообщение для превью чата; кэш общий с открытым чатом
export function useLastMessage(kind: ChatKind, targetId: string | undefined, enabled = true) {
	return useQuery({
		queryKey: ["chat", kind, targetId],
		queryFn: () => latestPage(kind, targetId!),
		enabled: enabled && !!targetId,
		refetchInterval: 15_000,
		retry: false,
		select: (page): ChatMessage | null => page.messages[0] ?? null,
	});
}

/**
 * История переписки: свежая страница опрашивается каждые несколько секунд,
 * более ранние сообщения догружаются по курсору (chat-service отдаёт их от новых к старым).
 */
export function useChat(kind: ChatKind, targetId: string | undefined, enabled = true) {
	const [store, setStore] = useState<Map<string, ChatMessage>>(() => new Map());
	const storeRef = useRef(store);
	const [hasOlder, setHasOlder] = useState(false);
	const [loadingOlder, setLoadingOlder] = useState(false);
	const [outgoing, setOutgoing] = useState<OutgoingMessage[]>([]);
	const seq = useRef(0);

	const path = targetId ? pathFor(kind, targetId) : "";

	const latest = useQuery({
		queryKey: ["chat", kind, targetId],
		queryFn: () => latestPage(kind, targetId!),
		enabled: enabled && !!targetId,
		// 403 у участника — чат ещё не получил событие о нём, доступ появится через секунды; прочие ошибки проверяем реже
		refetchInterval: (query) => {
			if (query.state.status !== "error") return 3_000;
			return isApiStatus(query.state.error, 403) ? 3_000 : 10_000;
		},
		refetchOnWindowFocus: true,
		retry: false,
		staleTime: 0,
	});

	const merge = useCallback((items: ChatMessage[], reset = false) => {
		const prev = storeRef.current;
		const next = reset ? new Map<string, ChatMessage>() : new Map(prev);
		let changed = reset;
		for (const m of items) {
			if (!next.has(m.id)) {
				next.set(m.id, m);
				changed = true;
			}
		}
		if (changed) {
			storeRef.current = next;
			setStore(next);
		}
	}, []);

	// Новая страница сливается с уже загруженными сообщениями
	useEffect(() => {
		const page = latest.data;
		if (!page) return;
		const prev = storeRef.current;
		const overlaps = page.messages.some((m) => prev.has(m.id));
		// разрыв между свежей страницей и старой историей — начинаем заново
		const reset = prev.size === 0 || (!overlaps && page.cursor !== null);
		if (reset) setHasOlder(page.cursor !== null);
		merge(page.messages, reset);
	}, [latest.data, merge]);

	const messages = useMemo(() => Array.from(store.values()).sort(byTime), [store]);

	const loadOlder = useCallback(async () => {
		if (!path || loadingOlder || !hasOlder || messages.length === 0) return;
		setLoadingOlder(true);
		try {
			const page = await api.get<MessagesPage>(`${path}?size=${PAGE_SIZE}&cursor=${messages[0].id}`);
			merge(page.messages);
			setHasOlder(page.cursor !== null);
		} catch {
			// следующая попытка — при следующей прокрутке вверх
		} finally {
			setLoadingOlder(false);
		}
	}, [path, loadingOlder, hasOlder, messages, merge]);

	const deliver = useCallback(
		async (localId: string, text: string) => {
			try {
				const body = kind === "request" ? { activityRequestId: targetId, message: text } : { recipientId: targetId, message: text };
				const saved = await api.post<ChatMessage>(kind === "request" ? "message/activity-request" : "message/private", body);
				setOutgoing((prev) => prev.filter((m) => m.localId !== localId));
				if (saved?.id) {
					merge([saved]);
				} else {
					latest.refetch();
				}
			} catch (err) {
				setOutgoing((prev) =>
					prev.map((m) => (m.localId === localId ? { ...m, state: "failed", error: errorMessage(err) } : m)),
				);
			}
		},
		[kind, targetId, latest, merge],
	);

	const send = useCallback(
		(raw: string) => {
			const text = raw.trim();
			if (!text || text.length > MAX_MESSAGE_LENGTH || !targetId) return false;
			const localId = `local-${++seq.current}`;
			setOutgoing((prev) => [...prev, { localId, message: text, createdAt: new Date().toISOString(), state: "sending" }]);
			deliver(localId, text);
			return true;
		},
		[deliver, targetId],
	);

	const retry = useCallback(
		(localId: string) => {
			const item = outgoing.find((m) => m.localId === localId);
			if (!item) return;
			setOutgoing((prev) => prev.map((m) => (m.localId === localId ? { ...m, state: "sending", error: undefined } : m)));
			deliver(localId, item.message);
		},
		[outgoing, deliver],
	);

	const discard = useCallback((localId: string) => {
		setOutgoing((prev) => prev.filter((m) => m.localId !== localId));
	}, []);

	return {
		messages,
		outgoing,
		isLoading: latest.isLoading,
		error: latest.error,
		hasOlder,
		loadingOlder,
		loadOlder,
		send,
		retry,
		discard,
	};
}
