import { useQuery } from "@tanstack/react-query";

import { api } from "@/lib/apiClient";
import type { Coords } from "@/lib/geo";

export interface RequestItem {
	id: string;
	title: string;
	sportName: string;
	maxPlayers: number;
	currentPlayers: number;
	eventDate: string;
	addressText: string;
	numberOfRounds: number;
	registrationOpen: boolean;
	latitude: number;
	longitude: number;
}

export interface ActiveRequestsParams {
	sportId?: string | null;
	startDate?: string | null;
	endDate?: string | null;
	near?: Coords | null;
	radiusMeters?: number;
}

// Бэкенд ищет только в радиусе от точки; без геолокации берём радиус больше половины окружности Земли
const WHOLE_EARTH_RADIUS_M = 20_100_000;

async function fetchActiveRequests(params: ActiveRequestsParams): Promise<RequestItem[]> {
	const search = new URLSearchParams({
		lat: String(params.near?.lat ?? 0),
		lon: String(params.near?.lon ?? 0),
		radius: String(params.near ? (params.radiusMeters ?? 10_000) : WHOLE_EARTH_RADIUS_M),
	});
	if (params.sportId) search.set("sportId", params.sportId);
	if (params.startDate) search.set("startDate", params.startDate);
	if (params.endDate) search.set("endDate", params.endDate);

	const data = await api.get<RequestItem[] | { content?: RequestItem[] }>(`requests?${search.toString()}`);
	if (Array.isArray(data)) return data;
	return Array.isArray(data?.content) ? data.content : [];
}

export function useActiveRequests(params: ActiveRequestsParams = {}, enabled = true) {
	return useQuery({
		queryKey: ["requests", "active", params],
		queryFn: () => fetchActiveRequests(params),
		enabled,
		staleTime: 30_000,
		placeholderData: (previous) => previous,
	});
}
