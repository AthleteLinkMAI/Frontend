import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { requestStatusMeta } from "@/lib/requestStatus";
import { sportEmoji } from "@/lib/sports";
import { rankMeta } from "@/lib/ranks";

export function StatusBadge({ status, className }: { status?: string | null; className?: string }) {
	const meta = requestStatusMeta(status);
	return (
		<Badge variant={meta.variant} className={className}>
			<span className="size-1.5 rounded-full bg-current" />
			{meta.label}
		</Badge>
	);
}

const SPORT_SIZES = {
	sm: "size-8 rounded-lg text-base",
	md: "size-11 rounded-xl text-xl",
	lg: "size-14 rounded-2xl text-3xl",
} as const;

export function SportIcon({
	sport,
	size = "md",
	className,
}: {
	sport?: string | null;
	size?: keyof typeof SPORT_SIZES;
	className?: string;
}) {
	return (
		<span
			role="img"
			aria-label={sport ?? "Спорт"}
			className={cn(
				"inline-flex shrink-0 items-center justify-center border border-border bg-secondary/80 leading-none",
				SPORT_SIZES[size],
				className,
			)}
		>
			{sportEmoji(sport)}
		</span>
	);
}

export function RankEmblem({ rank, className }: { rank?: string | null; className?: string }) {
	const meta = rankMeta(rank);
	return (
		<img
			src={meta.emblem}
			alt={meta.label}
			loading="lazy"
			draggable={false}
			className={cn("size-10 shrink-0 object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.45)]", className)}
		/>
	);
}

export function RankBadge({ rank, className }: { rank?: string | null; className?: string }) {
	const meta = rankMeta(rank);
	return (
		<span
			className={cn(
				"inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary/80 py-0.5 pl-0.5 pr-2.5 text-xs font-semibold",
				className,
			)}
			style={{ color: meta.color }}
		>
			<img src={meta.emblem} alt="" className="size-5 object-contain" draggable={false} />
			{meta.label}
		</span>
	);
}
