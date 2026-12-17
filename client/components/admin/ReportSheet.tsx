import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { ArrowRight, Ban, CheckCheck, ExternalLink, MessageSquareWarning, UserCog } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useConfirm } from "@/components/common/ConfirmProvider";
import { UserAvatar } from "@/components/common/UserAvatar";
import { BanDialog } from "@/components/admin/BanDialog";
import { closeReportsOn, useReport, useReportedMessage } from "@/hooks/useAdmin";
import { useIsDesktop } from "@/hooks/useMediaQuery";
import { useUserNames } from "@/hooks/useUserNames";
import { VIOLATIONS } from "@/components/reports/ReportDialog";
import { errorMessage } from "@/lib/errors";
import { formatDateTime, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";

interface ReportSheetProps {
	reportId: string | null;
	closed: boolean;
	onClose: () => void;
	// закрыты все жалобы на пользователя
	onResolved: (responderId: string) => void;
}

function Person({ id, name, caption }: { id: string; name: string; caption: string }) {
	return (
		<Link
			to={`/user/${id}`}
			className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl border border-border/70 bg-background/40 p-2.5 transition-colors hover:border-primary/40"
		>
			<UserAvatar seed={id} name={name} size="sm" />
			<span className="min-w-0">
				<span className="block text-[11px] uppercase tracking-wider text-muted-foreground">{caption}</span>
				<span className="block truncate text-sm font-semibold">{name}</span>
			</span>
		</Link>
	);
}

export function ReportSheet({ reportId, closed, onClose, onResolved }: ReportSheetProps) {
	const isDesktop = useIsDesktop();
	const confirm = useConfirm();
	const { data: report, isLoading, error } = useReport(reportId ?? undefined);
	const reported = useReportedMessage(report?.activityRequestId, report?.messageId);
	const people = report ? [report.reporterId, report.responderId, ...(reported.data?.context.map((m) => m.senderId) ?? [])] : [];
	const { data: names = {} } = useUserNames(Array.from(new Set(people)));
	const nameOf = (id: string) => (names[id] ? `@${names[id]}` : "пользователь");

	const [banTarget, setBanTarget] = useState<{ id: string; name: string } | null>(null);
	const [closing, setClosing] = useState(false);

	const closeAll = async () => {
		if (!report) return;
		const ok = await confirm({
			title: `Закрыть все жалобы на ${nameOf(report.responderId)}?`,
			description: "Используйте, когда нарушение разобрано: заблокировали пользователя или жалобы не подтвердились.",
			confirmLabel: "Закрыть жалобы",
		});
		if (!ok) return;
		setClosing(true);
		try {
			await closeReportsOn(report.responderId);
			toast.success("Жалобы закрыты");
			onResolved(report.responderId);
		} catch (err) {
			toast.error(errorMessage(err));
		} finally {
			setClosing(false);
		}
	};

	return (
		<>
			<Sheet open={!!reportId} onOpenChange={(open) => !open && onClose()}>
				<SheetContent side={isDesktop ? "right" : "bottom"} className="overflow-y-auto p-5 sm:p-6">
					<SheetHeader className="pr-8">
						<SheetTitle className="flex items-center gap-2">
							<MessageSquareWarning className="size-5 text-destructive" />
							Жалоба
						</SheetTitle>
						<SheetDescription>
							{report ? `Отправлена ${formatDateTime(report.createdAt)}` : "Загружаем подробности…"}
						</SheetDescription>
					</SheetHeader>

					{isLoading && (
						<div className="space-y-3">
							<Skeleton className="h-16 rounded-xl" />
							<Skeleton className="h-28 rounded-xl" />
						</div>
					)}
					{error && <p className="text-sm text-destructive">{errorMessage(error)}</p>}

					{report && (
						<div className="space-y-6">
							<div className="flex flex-wrap items-center gap-2">
								<Badge variant={report.violation === "FRAUD" ? "warning" : "destructive"}>
									{VIOLATIONS[report.violation]?.label ?? report.violation}
								</Badge>
								{closed && <Badge variant="secondary">Закрыта</Badge>}
							</div>

							<div className="flex items-center gap-2">
								<Person id={report.reporterId} name={nameOf(report.reporterId)} caption="Пожаловался" />
								<ArrowRight className="size-4 shrink-0 text-muted-foreground" />
								<Person id={report.responderId} name={nameOf(report.responderId)} caption="Нарушитель" />
							</div>

							<section className="space-y-2">
								<h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Описание</h3>
								<p className="whitespace-pre-wrap break-words rounded-xl bg-secondary/60 p-3 text-sm">{report.description}</p>
							</section>

							<section className="space-y-2">
								<h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Сообщение в чате игры</h3>
								{reported.isLoading ? (
									<Skeleton className="h-24 rounded-xl" />
								) : reported.isError ? (
									<p className="text-sm text-muted-foreground">{errorMessage(reported.error)}</p>
								) : !reported.data?.message ? (
									<p className="text-sm text-muted-foreground">Сообщение не найдено в истории чата.</p>
								) : (
									<div className="space-y-1.5 rounded-xl border border-border/70 bg-background/40 p-3">
										{reported.data.context.map((m) => {
											const target = m.id === report.messageId;
											return (
												<div
													key={m.id}
													className={cn(
														"rounded-lg px-3 py-2 text-sm",
														target ? "border border-destructive/50 bg-destructive/10" : "opacity-60",
													)}
												>
													<div className="mb-0.5 flex items-center justify-between gap-2 text-xs">
														<span className="font-semibold text-primary/90">{nameOf(m.senderId)}</span>
														<span className="text-muted-foreground">{formatTime(m.createdAt)}</span>
													</div>
													<p className="whitespace-pre-wrap break-words">{m.message}</p>
												</div>
											);
										})}
									</div>
								)}
								<Button asChild variant="link" size="sm" className="h-auto">
									<Link to={`/requests/${report.activityRequestId}`}>
										<ExternalLink />
										Открыть игру
									</Link>
								</Button>
							</section>

							<div className="grid gap-2 sm:grid-cols-2">
								<Button
									variant="destructive"
									onClick={() => setBanTarget({ id: report.responderId, name: nameOf(report.responderId) })}
								>
									<Ban />
									Заблокировать
								</Button>
								<Button variant="secondary" onClick={closeAll} loading={closing}>
									<CheckCheck />
									Закрыть все жалобы
								</Button>
								<Button asChild variant="ghost" className="sm:col-span-2">
									<Link to={`/admin/users?userId=${report.responderId}`}>
										<UserCog />
										Управление пользователем
									</Link>
								</Button>
							</div>
						</div>
					)}
				</SheetContent>
			</Sheet>

			<BanDialog
				user={banTarget}
				defaultReason={report ? `${VIOLATIONS[report.violation]?.label ?? ""}: ${report.description}`.slice(0, 255) : ""}
				onClose={() => setBanTarget(null)}
			/>
		</>
	);
}
