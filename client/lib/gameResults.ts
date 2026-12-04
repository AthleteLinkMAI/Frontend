import type { GameOutcome } from "@/hooks/useRequestDetail";

export const outcomeColor = (outcome: GameOutcome) =>
	outcome === "WIN"
		? "text-green-400"
		: outcome === "LOSS"
			? "text-red-400"
			: "text-white/70";

export const outcomeLabel = (outcome: GameOutcome) =>
	outcome === "WIN" ? "Победа" : outcome === "LOSS" ? "Поражение" : "Ничья";
