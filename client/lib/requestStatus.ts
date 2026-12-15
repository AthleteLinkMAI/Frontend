import type { BadgeProps } from "@/components/ui/badge";

export type RequestStatus = "PLANNED" | "ACTIVE" | "COMPLETED" | "CANCELLED" | "FROZEN";

export const REQUEST_STATUS: Record<RequestStatus, { label: string; variant: BadgeProps["variant"] }> = {
	PLANNED: { label: "Набор игроков", variant: "info" },
	ACTIVE: { label: "Идёт игра", variant: "warning" },
	COMPLETED: { label: "Завершена", variant: "success" },
	CANCELLED: { label: "Отменена", variant: "destructive" },
	FROZEN: { label: "Заморожена", variant: "secondary" },
};

export const requestStatusMeta = (status?: string | null) =>
	REQUEST_STATUS[(status ?? "PLANNED") as RequestStatus] ?? REQUEST_STATUS.PLANNED;
