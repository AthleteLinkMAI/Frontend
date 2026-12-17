import { useQuery } from "@tanstack/react-query";
import { api, ApiError } from "@/lib/apiClient";
import { useAuth } from "./useAuth";


export interface Participant {
	userId: string;
	role: "ORGANIZER" | "PLAYER";
	status: "PENDING" | "ACCEPTED" | "KICKED";
	joinedAt: string;
}

export type RequestStatus = "PLANNED" | "ACTIVE" | "COMPLETED" | "CANCELLED" | "FROZEN";

export interface RequestDetail {
	id: string;
	title: string;
	description: string;
	sportName: string;
	maxPlayers: number;
	currentPlayers: number;
	eventDate: string;
	addressText: string;
	numberOfRounds: number;
	latitude: number;
	longitude: number;
	status: RequestStatus;
	registrationOpen: boolean;
	organizerId: string;
	participants: Participant[];
}

export type GameResultStatus = "PENDING" | "CONFIRMED" | "DISPUTED";
export type GameOutcome = "WIN" | "LOSS" | "DRAW";

export interface PlayerResultDto {
	userId: string;
	outcome: GameOutcome;
	ratingChange: number | null;
}

export interface RoundResultDetailsDto {
	id: string;
	activityRequestId: string;
	roundNumber: number;
	sportId: string;
	status: GameResultStatus;
	createdAt: string;
	players: PlayerResultDto[];
}

export async function fetchRequestDetail(id: string): Promise<RequestDetail> {
	const data = await api.get<RequestDetail>(`requests/${id}`);
	return { ...data, participants: data.participants ?? [] };
}

export function useRequestDetail(id: string) {
	const { user } = useAuth();

	return useQuery({
		queryKey: ["request", id],
		queryFn: () => fetchRequestDetail(id),
		enabled: !!id && !!user,
		// пока игра не завершена, состав и статус меняют другие игроки — подтягиваем изменения
		refetchInterval: (query) => {
			const status = query.state.data?.status;
			return status === "PLANNED" || status === "ACTIVE" ? 15_000 : false;
		},
	});
}

// Заявки на участие (статус PENDING) — видит только организатор до начала игры
export interface PendingJoinRequest {
	participantId: string;
	requestId: string;
	userId: string;
}

export function useJoinRequests(id: string | undefined, enabled: boolean) {
	return useQuery({
		queryKey: ["request", id, "join-requests"],
		queryFn: () => api.get<PendingJoinRequest[]>(`requests/${id}/join-requests`),
		enabled: !!id && enabled,
		refetchInterval: 10_000,
		retry: false,
	});
}

export interface VoteDto {
	id: string;
	activityRequestId: string;
	roundNumber: number;
	// userId проголосовавшего (имя берём из profile-service вместе с участниками)
	voterId: string;
	is_agreed: boolean;
}

function sortRounds(data: RoundResultDetailsDto[] | null): RoundResultDetailsDto[] {
	if (!data) return [];
	return data
		.slice()
		.sort((a, b) => a.roundNumber - b.roundNumber)
		.map((r) => ({ ...r, players: r.players ?? [] }));
}

// Раунды идущей игры; 404 — организатор ещё не внёс ни одного результата
export function useRoundResults(id: string | undefined, enabled: boolean) {
	return useQuery({
		queryKey: ["request", id, "rounds"],
		queryFn: async (): Promise<RoundResultDetailsDto[]> => {
			try {
				return sortRounds(
					await api.get<RoundResultDetailsDto[] | null>(`results/by-request/${id}`)
				);
			} catch (err) {
				if (err instanceof ApiError && err.status === 404) return [];
				throw err;
			}
		},
		enabled: !!id && enabled,
		refetchInterval: 10_000,
	});
}

// Голоса по раундам; game-service отдаёт их только участникам заявки
export function useRoundVotes(id: string | undefined, enabled: boolean) {
	return useQuery({
		queryKey: ["request", id, "votes"],
		queryFn: () => api.get<VoteDto[]>(`voting/${id}`),
		enabled: !!id && enabled,
		refetchInterval: 10_000,
		retry: false,
	});
}

export function useGameResult(id: string | undefined, enabled: boolean) {
	return useQuery({
		queryKey: ["request", id, "result"],
		queryFn: async (): Promise<RoundResultDetailsDto[]> =>
			sortRounds(
				await api.get<RoundResultDetailsDto[] | null>(`results/by-request/${id}`)
			),
		enabled: !!id && enabled,
		staleTime: 30_000,
		retry: (failureCount, error) => {
			// 404 — результата ещё нет, ретраим
			if (error instanceof ApiError && error.status === 404) {
				return failureCount < 5;
			}
			return false;
		},
		retryDelay: 2000,
	});
}