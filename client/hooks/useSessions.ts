import { useQuery } from "@tanstack/react-query";

import { api } from "@/lib/apiClient";

export interface Session {
	sessionId: string;
	expiration: string;
	lastUsed: string;
	userAgent: string | null;
	ipAddress: string | null;
}

export const SESSIONS_QUERY_KEY = ["sessions"] as const;

export function useSessions(enabled = true) {
	return useQuery({
		queryKey: SESSIONS_QUERY_KEY,
		queryFn: async () => (await api.get<Session[]>("session")) ?? [],
		enabled,
		staleTime: 30_000,
	});
}

// DELETE /session принимает UUID в JSON-кавычках
export const terminateSession = (sessionId: string) => api.delete<void>("session", { body: sessionId, json: true });

export const terminateAllSessions = () => api.delete<void>("session/all");

const BROWSERS: [RegExp, string][] = [
	[/YaBrowser/i, "Яндекс Браузер"],
	[/Edg\//i, "Edge"],
	[/OPR\//i, "Opera"],
	[/Firefox\//i, "Firefox"],
	[/Chrome\//i, "Chrome"],
	[/Safari\//i, "Safari"],
];

const SYSTEMS: [RegExp, string][] = [
	[/iPhone|iPad/i, "iOS"],
	[/Android/i, "Android"],
	[/Windows/i, "Windows"],
	[/Mac OS X|Macintosh/i, "macOS"],
	[/Linux/i, "Linux"],
];

export function describeDevice(userAgent: string | null): { browser: string; system: string | null; mobile: boolean } {
	if (!userAgent) return { browser: "Неизвестное устройство", system: null, mobile: false };
	const browser = BROWSERS.find(([re]) => re.test(userAgent))?.[1] ?? "Другое устройство";
	const system = SYSTEMS.find(([re]) => re.test(userAgent))?.[1] ?? null;
	return { browser, system, mobile: /Mobile|Android|iPhone|iPad/i.test(userAgent) };
}
