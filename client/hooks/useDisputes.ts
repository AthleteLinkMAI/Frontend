import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/apiClient";
import type { RoundResultDetailsDto, VoteDto } from "./useRequestDetail";

// Раунд, голосование по которому закончилось конфликтом (game-service, только для админа)
export interface DisputedRoundDto {
	round: RoundResultDetailsDto;
	organizerId: string | null;
	votes: VoteDto[];
}

export const DISPUTES_QUERY_KEY = ["disputes"] as const;

export function useDisputedRounds(enabled: boolean) {
	return useQuery({
		queryKey: DISPUTES_QUERY_KEY,
		queryFn: () => api.get<DisputedRoundDto[]>("results/disputed"),
		enabled,
		refetchInterval: 30_000,
	});
}

// confirmed = true — засчитать записанный результат, false — аннулировать раунд
export function resolveDispute(roundId: string, confirmed: boolean) {
	return api.post<void>(`results/${roundId}/resolution`, { confirmed });
}
