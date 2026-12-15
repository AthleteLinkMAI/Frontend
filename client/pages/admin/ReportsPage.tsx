import { useMemo, useState } from "react";
import { ChevronRight, Flag, Inbox, ShieldCheck } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { EmptyState } from "@/components/common/EmptyState";
import { PageHeader } from "@/components/common/PageHeader";
import { UserAvatar } from "@/components/common/UserAvatar";
import { ReportSheet } from "@/components/admin/ReportSheet";
import { VIOLATIONS } from "@/components/reports/ReportDialog";
import { useClosedReports, useReports, type ShortReport, type Violation } from "@/hooks/useAdmin";
import { useUserNames } from "@/hooks/useUserNames";
import { errorMessage } from "@/lib/errors";
import { plural } from "@/lib/format";
import { cn } from "@/lib/utils";

type Filter = "ALL" | Violation;

function Stat({ label, value, accent }: { label: string; value: number; accent?: boolean }) {
	return (
		<div className="surface p-3 sm:p-4">
			<p className="text-[10px] font-medium text-muted-foreground sm:text-xs sm:uppercase sm:tracking-wider">{label}</p>
			<p className={cn("mt-1 font-display text-2xl font-semibold tabular-nums", accent && "text-primary")}>{value}</p>
		</div>
	);
}

export default function ReportsPage() {
	const reports = useReports();
	const { closed, markClosed } = useClosedReports();
	const [filter, setFilter] = useState<Filter>("ALL");
	const [showClosed, setShowClosed] = useState(false);
	const [openId, setOpenId] = useState<string | null>(null);

	const all = useMemo(() => reports.data?.pages.flat() ?? [], [reports.data]);
	const ids = useMemo(() => Array.from(new Set(all.flatMap((r) => [r.reporterId, r.responderId]))), [all]);
	const { data: names = {} } = useUserNames(ids);
	const nameOf = (id: string) => (names[id] ? `@${names[id]}` : "пользователь");

	const perResponder = useMemo(() => {
		const counts = new Map<string, number>();
		all.filter((r) => !closed.has(r.id)).forEach((r) => counts.set(r.responderId, (counts.get(r.responderId) ?? 0) + 1));
		return counts;
	}, [all, closed]);

	const visible = all.filter((r) => (filter === "ALL" || r.violation === filter) && (showClosed || !closed.has(r.id)));
	const openCount = all.filter((r) => !closed.has(r.id)).length;

	const onResolved = (responderId: string) => {
		markClosed(all.filter((r) => r.responderId === responderId).map((r) => r.id));
		setOpenId(null);
	};

	const row = (r: ShortReport) => {
		const isClosed = closed.has(r.id);
		const count = perResponder.get(r.responderId) ?? 0;
		return (
			<li key={r.id}>
				<button
					onClick={() => setOpenId(r.id)}
					className={cn(
						"flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-secondary/60 sm:px-5",
						isClosed && "opacity-55",
					)}
				>
					<UserAvatar seed={r.responderId} name={names[r.responderId]} size="md" />
					<div className="min-w-0 flex-1">
						<p className="truncate text-sm font-semibold">
							{nameOf(r.responderId)}
							{count > 1 && !isClosed && (
								<span className="ml-2 rounded-full bg-destructive/15 px-2 py-0.5 text-[11px] font-semibold text-destructive">
									{count} {plural(count, ["жалоба", "жалобы", "жалоб"])}
								</span>
							)}
						</p>
						<p className="truncate text-xs text-muted-foreground">от {nameOf(r.reporterId)}</p>
					</div>
					{isClosed && <Badge variant="secondary">Закрыта</Badge>}
					<Badge variant={r.violation === "FRAUD" ? "warning" : "destructive"}>
						{VIOLATIONS[r.violation]?.label ?? r.violation}
					</Badge>
					<ChevronRight className="size-4 shrink-0 text-muted-foreground" />
				</button>
			</li>
		);
	};

	return (
		<div className="animate-fade-in-up">
			<PageHeader
				eyebrow="Админ-панель"
				title="Жалобы"
				description="Жалобы игроков на сообщения в чатах игр. Откройте жалобу, чтобы увидеть сообщение и принять меры."
			/>

			<div className="mb-6 grid grid-cols-3 gap-3">
				<Stat label="Открытые" value={openCount} accent />
				<Stat label="Нарушителей" value={perResponder.size} />
				<Stat label="Всего" value={all.length} />
			</div>

			<div className="mb-4 flex flex-wrap items-center justify-between gap-3">
				<div className="flex gap-1.5 rounded-xl border border-border bg-secondary/50 p-1">
					{(["ALL", "OFFENCE", "FRAUD"] as Filter[]).map((f) => (
						<button
							key={f}
							onClick={() => setFilter(f)}
							className={cn(
								"rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
								filter === f ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
							)}
						>
							{f === "ALL" ? "Все" : VIOLATIONS[f].label}
						</button>
					))}
				</div>
				<label className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
					<Switch checked={showClosed} onCheckedChange={setShowClosed} />
					Показывать закрытые
				</label>
			</div>

			<Card className="overflow-hidden">
				{reports.isLoading ? (
					<div className="space-y-2 p-4">
						{Array.from({ length: 4 }).map((_, i) => (
							<Skeleton key={i} className="h-14 rounded-xl" />
						))}
					</div>
				) : reports.isError ? (
					<EmptyState icon={<Flag />} title="Не удалось загрузить жалобы" description={errorMessage(reports.error)} />
				) : visible.length === 0 ? (
					<EmptyState
						icon={all.length ? <ShieldCheck /> : <Inbox />}
						title={all.length ? "Всё разобрано" : "Жалоб пока нет"}
						description={
							all.length
								? "Открытых жалоб по выбранному фильтру нет."
								: "Когда игроки пожалуются на сообщения в чатах, жалобы появятся здесь."
						}
					/>
				) : (
					<ul className="divide-y divide-border/60">{visible.map(row)}</ul>
				)}
				{reports.hasNextPage && (
					<div className="border-t border-border/60 p-3 text-center">
						<Button variant="ghost" size="sm" onClick={() => reports.fetchNextPage()} loading={reports.isFetchingNextPage}>
							Загрузить ещё
						</Button>
					</div>
				)}
			</Card>

			<p className="mt-3 text-xs text-muted-foreground">
				Сервер не помечает закрытые жалобы в списке — отметки «Закрыта» хранятся на этом устройстве.
			</p>

			<ReportSheet
				reportId={openId}
				closed={!!openId && closed.has(openId)}
				onClose={() => setOpenId(null)}
				onResolved={onResolved}
			/>
		</div>
	);
}
