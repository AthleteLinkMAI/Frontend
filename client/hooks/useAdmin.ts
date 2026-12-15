import { useCallback, useState } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";

import { api } from "@/lib/apiClient";
import type { ChatMessage } from "@/hooks/useChat";
import type { UserRole } from "@/hooks/useAuth";

export type Violation = "OFFENCE" | "FRAUD";

export interface ShortReport {
	id: string;
	reporterId: string;
	responderId: string;
	violation: Violation;
}

export interface Report extends ShortReport {
	activityRequestId: string;
	messageId: string;
	description: string;
	createdAt: string;
}

const REPORTS_PAGE = 20;

// chat-service отдаёт жалобы страницами с нуля, без признака «закрыта»
export function useReports() {
	return useInfiniteQuery({
		queryKey: ["admin", "reports"],
		initialPageParam: 0,
		queryFn: ({ pageParam }) => api.get<ShortReport[]>(`report/all?page=${pageParam}&size=${REPORTS_PAGE}`),
		getNextPageParam: (last, pages) => (last.length === REPORTS_PAGE ? pages.length : undefined),
		refetchInterval: 30_000,
	});
}

export function useReport(reportId: string | undefined) {
	return useQuery({
		queryKey: ["admin", "report", reportId],
		queryFn: () => api.get<Report>(`report?reportId=${reportId}`),
		enabled: !!reportId,
	});
}

export function useUserReports(userId: string | undefined) {
	return useQuery({
		queryKey: ["admin", "user-reports", userId],
		queryFn: () => api.get<ShortReport[]>(`report/${userId}?page=0&size=50`),
		enabled: !!userId,
	});
}

// Отдельного эндпоинта для сообщения нет — ищем его в истории чата игры (модераторам она доступна)
export function useReportedMessage(requestId: string | undefined, messageId: string | undefined) {
	return useQuery({
		queryKey: ["admin", "reported-message", requestId, messageId],
		queryFn: async (): Promise<{ message: ChatMessage | null; context: ChatMessage[] }> => {
			let cursor: string | null = null;
			for (let page = 0; page < 10; page++) {
				const data: { messages: ChatMessage[]; cursor: string | null } = await api.get(
					`message/activity-request/${requestId}?size=100${cursor ? `&cursor=${cursor}` : ""}`,
				);
				const index = data.messages.findIndex((m) => m.id === messageId);
				if (index >= 0) {
					// соседние сообщения помогают понять контекст (страница идёт от новых к старым)
					const context = data.messages.slice(Math.max(0, index - 2), index + 3).reverse();
					return { message: data.messages[index], context };
				}
				if (!data.cursor) break;
				cursor = data.cursor;
			}
			return { message: null, context: [] };
		},
		enabled: !!requestId && !!messageId,
		staleTime: 60_000,
	});
}

export const closeReportsOn = (responderId: string) => api.delete<void>(`report/${responderId}`);

export interface BanPayload {
	userToBan: string;
	reason: string;
	// null — бессрочно
	expiration: string | null;
}

export const banUser = (payload: BanPayload) => api.post("ban", payload);

// DELETE /ban ждёт UUID JSON-строкой в теле
export const unbanUser = (userId: string) => api.delete<void>("ban", { body: userId, json: true });

export interface CredentialsDto {
	id: string;
	role: UserRole;
	email: string;
	isVerified: boolean;
	isBanned: boolean;
}

export const setUserRole = (userId: string, newRole: Exclude<UserRole, "ADMIN">) =>
	api.put<CredentialsDto>("user/role", { userId, newRole });

const CLOSED_KEY = "al:closed-reports";

function readClosed(): string[] {
	try {
		return JSON.parse(localStorage.getItem(CLOSED_KEY) ?? "[]");
	} catch {
		return [];
	}
}

/**
 * Бэкенд закрывает жалобы, но в списке их не помечает — запоминаем закрытые на этом устройстве,
 * чтобы модератор видел, что уже разобрано.
 */
export function useClosedReports() {
	const [closed, setClosed] = useState<Set<string>>(() => new Set(readClosed()));

	const markClosed = useCallback((ids: string[]) => {
		setClosed((prev) => {
			const next = new Set(prev);
			ids.forEach((id) => next.add(id));
			try {
				localStorage.setItem(CLOSED_KEY, JSON.stringify(Array.from(next).slice(-1000)));
			} catch {
				// хранилище недоступно — отметка проживёт до перезагрузки
			}
			return next;
		});
	}, []);

	return { closed, markClosed };
}
