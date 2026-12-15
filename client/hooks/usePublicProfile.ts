import { useInfiniteQuery, useQuery } from "@tanstack/react-query";

import { api, ApiError } from "@/lib/apiClient";
import type { GameOutcome } from "@/hooks/useRequestDetail";
import type { MessagePolicy, UserRole } from "@/hooks/useAuth";

// Публичные данные пользователя из GET /user?userIds=
export interface CommonStatsDto {
	id: string;
	nickname: string;
	name: string | null;
	surname: string | null;
	age: number;
	registrationDate: string;
	role?: UserRole;
	isVerified?: boolean;
	messagePolicy?: MessagePolicy;
}

export interface RankDto {
	name: string;
	tier: number;
	scoreMin: number;
	scoreMax: number;
}

export interface PlayerSummary {
	sportsPlayed: number;
	roundsPlayed: number;
	wins: number;
	losses: number;
	draws: number;
}

export interface BestSport {
	sportId: string;
	score: number;
	nextRankScore: number | null;
	leaderboardPlace: number;
	wins: number;
	winRatePercent: number;
	rank: RankDto;
}

export interface OtherSport {
	sportId: string;
	score: number;
	nextRankScore: number | null;
	rank: RankDto;
}

export interface PlayerRound {
	roundResultId: string;
	activityRequestId: string;
	roundNumber: number;
	sportId: string;
	outcome: GameOutcome;
	ratingChange: number | null;
	createdAt: string;
}

export interface PlayerStats {
	summary: PlayerSummary | null;
	bestSport: BestSport | null;
	otherSports: OtherSport[];
}

// Пока игрок не сыграл ни одного раунда, game-service отвечает 404 «Player not found»
async function orEmpty<T>(promise: Promise<T>, empty: T): Promise<T> {
	try {
		return (await promise) ?? empty;
	} catch (err) {
		if (err instanceof ApiError && err.status === 404) return empty;
		throw err;
	}
}

export function useProfileCommon(userId: string | undefined) {
	return useQuery({
		queryKey: ["profile", userId],
		queryFn: async () => {
			const list = await api.get<CommonStatsDto[]>(`user?userIds=${userId}`);
			if (!list?.length) throw new ApiError(404, { message: "User not found" });
			return list[0];
		},
		enabled: !!userId,
		staleTime: 60_000,
	});
}

export function usePlayerStats(userId: string | undefined) {
	return useQuery({
		queryKey: ["player-stats", userId],
		queryFn: async (): Promise<PlayerStats> => {
			const [summary, bestSport, otherSports] = await Promise.all([
				orEmpty(api.get<{ summary: PlayerSummary }>(`players/${userId}`).then((r) => r?.summary ?? null), null),
				orEmpty(api.get<BestSport | undefined>(`players/${userId}/best-sport`).then((r) => r ?? null), null),
				orEmpty(api.get<OtherSport[]>(`players/${userId}/other-sports`), []),
			]);
			return { summary, bestSport, otherSports };
		},
		enabled: !!userId,
		staleTime: 60_000,
	});
}

export const MATCHES_PAGE_SIZE = 10;

export function usePlayerMatches(userId: string | undefined) {
	return useInfiniteQuery({
		queryKey: ["player-matches", userId],
		initialPageParam: 1,
		queryFn: ({ pageParam }) =>
			orEmpty(api.get<PlayerRound[]>(`players/${userId}/matches/${pageParam}/${MATCHES_PAGE_SIZE}`), []),
		getNextPageParam: (last, pages) => (last.length === MATCHES_PAGE_SIZE ? pages.length + 1 : undefined),
		enabled: !!userId,
		staleTime: 60_000,
	});
}

export interface PlayerSportDetails {
	sportId: string;
	roundsPlayed: number;
	wins: number;
	losses: number;
	draws: number;
	score: number;
	leaderboardPlace: number;
	rank: RankDto;
}

// null — игрок ещё не играл в этот вид спорта
export function usePlayerSportDetails(userId: string | undefined, sportId: string | null) {
	return useQuery({
		queryKey: ["player-stats", userId, "sport", sportId],
		queryFn: () =>
			orEmpty(
				api.get<PlayerSportDetails>(`players/${userId}/sports/${encodeURIComponent(sportId!)}`).then((r) => r ?? null),
				null,
			),
		enabled: !!userId && !!sportId,
		staleTime: 60_000,
	});
}
