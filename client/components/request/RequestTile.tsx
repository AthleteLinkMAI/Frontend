import type { CSSProperties, ReactNode } from "react";
import { Link } from "react-router-dom";
import { CalendarClock, Crown, Lock, MapPin, Navigation } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { SportIcon, StatusBadge } from "@/components/common/badges";
import { formatEventDate, plural } from "@/lib/format";
import { formatDistance } from "@/lib/geo";
import { cn } from "@/lib/utils";

export interface RequestTileData {
	id: string;
	title: string;
	sportName: string;
	maxPlayers: number;
	currentPlayers: number;
	eventDate: string;
	addressText: string;
	registrationOpen?: boolean;
	status?: string;
}

interface RequestTileProps {
	request: RequestTileData;
	distance?: number | null;
	showStatus?: boolean;
	organizer?: boolean;
	// Карточка без ссылки — для предпросмотра в форме
	preview?: boolean;
	index?: number;
	className?: string;
}

const FINISHED = new Set(["COMPLETED", "CANCELLED", "FROZEN"]);

export function RequestTile({ request, distance, showStatus, organizer, preview, index = 0, className }: RequestTileProps) {
	const max = Math.max(1, request.maxPlayers ?? 1);
	const current = Math.min(Math.max(0, request.currentPlayers ?? 0), max);
	const free = max - current;
	const finished = FINISHED.has(request.status ?? "");
	const closed = !finished && request.status !== "ACTIVE" && request.registrationOpen === false;
	const style: CSSProperties | undefined = index < 12 ? { animationDelay: `${index * 35}ms` } : undefined;

	let seats: string;
	if (finished || request.status === "ACTIVE") seats = `${current} ${plural(current, ["участник", "участника", "участников"])}`;
	else if (free === 0) seats = "Мест нет";
	else seats = `Осталось ${free} ${plural(free, ["место", "места", "мест"])}`;

	const classes = cn(
		"surface group flex flex-col p-4 sm:p-5",
		!preview &&
			"surface-interactive animate-fade-in-up focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
		finished && "opacity-80 hover:opacity-100",
		className,
	);

	const body = (
		<>
			<div className="flex items-start gap-3">
				<SportIcon sport={request.sportName} />
				<div className="min-w-0 flex-1">
					<p className="truncate text-xs font-medium text-muted-foreground">{request.sportName}</p>
					<h3 className={cn("mt-0.5 line-clamp-2 break-words font-semibold leading-snug text-foreground transition-colors", !preview && "group-hover:text-primary")}>
						{request.title}
					</h3>
				</div>
				{showStatus ? (
					<StatusBadge status={request.status} className="shrink-0" />
				) : distance != null ? (
					<Badge variant="secondary" className="shrink-0">
						<Navigation />
						{formatDistance(distance)}
					</Badge>
				) : null}
			</div>

			<div className="mt-4 space-y-2 text-sm">
				<div className="flex items-center gap-2 text-foreground/90">
					<CalendarClock className="size-4 shrink-0 text-primary" />
					<span className="truncate">{formatEventDate(request.eventDate)}</span>
				</div>
				<div className="flex items-center gap-2 text-muted-foreground">
					<MapPin className="size-4 shrink-0" />
					<span className="truncate" title={request.addressText}>
						{request.addressText}
					</span>
				</div>
				{organizer && (
					<div className="flex items-center gap-2 font-medium text-primary">
						<Crown className="size-4 shrink-0" />
						Вы организатор
					</div>
				)}
			</div>

			<div className="mt-auto pt-4">
				<div className="flex items-center justify-between gap-2 text-xs">
					<span className="font-medium text-foreground/85">
						{current} / {max} {plural(max, ["игрок", "игрока", "игроков"])}
					</span>
					{closed ? (
						<span className="inline-flex items-center gap-1 text-muted-foreground">
							<Lock className="size-3" />
							Набор закрыт
						</span>
					) : (
						<span className={cn(free === 0 || finished ? "text-muted-foreground" : "font-medium text-primary")}>
							{seats}
						</span>
					)}
				</div>
				<Progress
					value={(current / max) * 100}
					className="mt-2 h-1.5"
					indicatorClassName={finished ? "bg-none bg-muted-foreground/50" : undefined}
				/>
			</div>
		</>
	);

	if (preview) return <div className={classes}>{body}</div>;

	return (
		<Link to={`/requests/${request.id}`} style={style} className={classes}>
			{body}
		</Link>
	);
}

export function RequestTileSkeleton() {
	return (
		<div className="surface flex flex-col p-4 sm:p-5">
			<div className="flex items-start gap-3">
				<Skeleton className="size-11 rounded-xl" />
				<div className="flex-1 space-y-2">
					<Skeleton className="h-3 w-20" />
					<Skeleton className="h-4 w-4/5" />
				</div>
			</div>
			<Skeleton className="mt-5 h-3.5 w-1/2" />
			<Skeleton className="mt-2.5 h-3.5 w-3/4" />
			<Skeleton className="mt-6 h-1.5 w-full" />
		</div>
	);
}

export function RequestGrid({ children, className }: { children: ReactNode; className?: string }) {
	return <div className={cn("grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3", className)}>{children}</div>;
}
