import type { BadgeProps } from "@/components/ui/badge";
import type { GameOutcome, GameResultStatus } from "@/hooks/useRequestDetail";

export const outcomeColor = (outcome: GameOutcome) =>
	outcome === "WIN" ? "text-success" : outcome === "LOSS" ? "text-destructive" : "text-muted-foreground";

export const outcomeLabel = (outcome: GameOutcome) =>
	outcome === "WIN" ? "Победа" : outcome === "LOSS" ? "Поражение" : "Ничья";

export const outcomeVariant = (outcome: GameOutcome): BadgeProps["variant"] =>
	outcome === "WIN" ? "success" : outcome === "LOSS" ? "destructive" : "secondary";

export const ROUND_STATUS: Record<GameResultStatus, { label: string; variant: BadgeProps["variant"] }> = {
	PENDING: { label: "Ждёт подтверждения", variant: "warning" },
	CONFIRMED: { label: "Подтверждён", variant: "success" },
	DISPUTED: { label: "Оспорен", variant: "destructive" },
};

export const formatRatingChange = (value: number | null | undefined) =>
	value == null ? "" : value > 0 ? `+${value}` : value < 0 ? `−${Math.abs(value)}` : "0";
