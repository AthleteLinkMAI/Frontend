// Ранги из game-service (RankTiers): BRONZE → MASTER
export type RankName = "BRONZE" | "SILVER" | "GOLD" | "DIAMOND" | "MYTHIC" | "LEGEND" | "MASTER";

interface RankMeta {
	label: string;
	emblem: string;
	color: string;
	min: number;
}

export const RANKS: Record<RankName, RankMeta> = {
	BRONZE: { label: "Бронза", emblem: "/ranks/bronze.webp", color: "#d08a4f", min: 0 },
	SILVER: { label: "Серебро", emblem: "/ranks/silver.webp", color: "#c9ced6", min: 500 },
	GOLD: { label: "Золото", emblem: "/ranks/gold.webp", color: "#f5c33b", min: 1000 },
	DIAMOND: { label: "Алмаз", emblem: "/ranks/diamond.webp", color: "#5fd3e6", min: 1500 },
	MYTHIC: { label: "Мифический", emblem: "/ranks/mythic.webp", color: "#b18cff", min: 2000 },
	LEGEND: { label: "Легенда", emblem: "/ranks/legend.webp", color: "#ff6b6b", min: 2500 },
	MASTER: { label: "Мастер", emblem: "/ranks/master.webp", color: "#ffb347", min: 3000 },
};

export const RANK_ORDER = Object.keys(RANKS) as RankName[];

export function rankMeta(name?: string | null): RankMeta {
	return (name && RANKS[name as RankName]) || RANKS.BRONZE;
}

// Последний ранг в game-service заканчивается на Integer.MAX_VALUE
export const isOpenEndedMax = (max: number | null | undefined) => max == null || max >= 2_000_000_000;

// Прогресс внутри ранга, 0..100
export function rankProgress(score: number, min: number, max: number): number {
	if (isOpenEndedMax(max)) return 100;
	const range = max + 1 - min;
	if (range <= 0) return 0;
	return Math.max(0, Math.min(100, ((score - min) / range) * 100));
}
