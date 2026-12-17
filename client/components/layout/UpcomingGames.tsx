import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarClock, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { SportIcon, StatusBadge } from "@/components/common/badges";
import { Spinner } from "@/components/common/Spinner";
import { useAuth } from "@/hooks/useAuth";
import { useUserRequests } from "@/hooks/useUserRequests";
import { formatEventDate } from "@/lib/format";

export function UpcomingGames() {
	const { user } = useAuth();
	const [open, setOpen] = useState(false);
	const { data, isLoading } = useUserRequests({
		userId: user?.id,
		forOrganizer: false,
		statuses: ["PLANNED", "ACTIVE"],
	});

	const games = useMemo(() => {
		const all = data?.pages.flatMap((p) => p.content) ?? [];
		return [...all].sort((a, b) => new Date(a.eventDate).getTime() - new Date(b.eventDate).getTime());
	}, [data]);

	return (
		<Popover open={open} onOpenChange={setOpen}>
			<PopoverTrigger asChild>
				<Button variant="secondary" size="default" className="relative gap-2 px-3" aria-label="Ближайшие игры">
					<CalendarClock />
					<span className="hidden sm:inline">Ближайшие</span>
					{games.length > 0 && (
						<span className="ml-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-bold text-primary-foreground">
							{games.length}
						</span>
					)}
				</Button>
			</PopoverTrigger>
			<PopoverContent align="end" className="w-[min(92vw,380px)] p-2">
				<div className="flex items-center justify-between px-2 pb-2 pt-1">
					<p className="text-sm font-semibold">Ближайшие игры</p>
					<Link
						to="/my-requests"
						onClick={() => setOpen(false)}
						className="text-xs font-medium text-primary hover:underline"
					>
						Все мои игры
					</Link>
				</div>
				{isLoading ? (
					<div className="flex justify-center py-6">
						<Spinner />
					</div>
				) : games.length === 0 ? (
					<div className="px-3 pb-4 pt-2 text-center text-sm text-muted-foreground">
						Пока нет запланированных игр.
						<Link
							to="/requests"
							onClick={() => setOpen(false)}
							className="mt-2 block font-medium text-primary hover:underline"
						>
							Найти игру рядом
						</Link>
					</div>
				) : (
					<ul className="max-h-[360px] space-y-1 overflow-y-auto">
						{games.slice(0, 6).map((game) => (
							<li key={game.id}>
								<Link
									to={`/requests/${game.id}`}
									onClick={() => setOpen(false)}
									className="flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-secondary"
								>
									<SportIcon sport={game.sportName} size="sm" />
									<div className="min-w-0 flex-1">
										<p className="truncate text-sm font-medium">{game.title}</p>
										<p className="text-xs text-muted-foreground">{formatEventDate(game.eventDate)}</p>
									</div>
									{game.status === "ACTIVE" ? (
										<StatusBadge status={game.status} />
									) : (
										<ChevronRight className="size-4 text-muted-foreground" />
									)}
								</Link>
							</li>
						))}
					</ul>
				)}
			</PopoverContent>
		</Popover>
	);
}
