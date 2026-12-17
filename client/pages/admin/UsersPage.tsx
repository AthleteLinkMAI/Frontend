import { useMemo, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Ban, ExternalLink, Search, ShieldCheck, ShieldOff, UserRound, UsersRound } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useConfirm } from "@/components/common/ConfirmProvider";
import { EmptyState } from "@/components/common/EmptyState";
import { PageHeader } from "@/components/common/PageHeader";
import { UserAvatar } from "@/components/common/UserAvatar";
import { BanDialog } from "@/components/admin/BanDialog";
import { ReportSheet } from "@/components/admin/ReportSheet";
import { ROLE_LABEL } from "@/components/layout/UserMenu";
import { VIOLATIONS } from "@/components/reports/ReportDialog";
import { setUserRole, unbanUser, useClosedReports, useReports, useUserReports, type CredentialsDto } from "@/hooks/useAdmin";
import { useAuth, type UserRole } from "@/hooks/useAuth";
import type { CommonStatsDto } from "@/hooks/usePublicProfile";
import { useUserNames } from "@/hooks/useUserNames";
import { api } from "@/lib/apiClient";
import { errorMessage } from "@/lib/errors";
import { formatAge, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function useUserById(userId: string | null) {
	return useQuery({
		queryKey: ["admin", "user", userId],
		queryFn: async () => (await api.get<CommonStatsDto[]>(`user?userIds=${userId}`))?.[0] ?? null,
		enabled: !!userId,
	});
}

export default function UsersPage() {
	const { user: me } = useAuth();
	const queryClient = useQueryClient();
	const confirm = useConfirm();
	const [params, setParams] = useSearchParams();
	const userId = params.get("userId");
	const [query, setQuery] = useState(userId ?? "");
	const [queryError, setQueryError] = useState<string | null>(null);

	const target = useUserById(userId);
	const userReports = useUserReports(userId ?? undefined);
	const recent = useReports();
	const { closed, markClosed } = useClosedReports();
	const [banTarget, setBanTarget] = useState<{ id: string; name: string } | null>(null);
	const [openReport, setOpenReport] = useState<string | null>(null);
	const [credentials, setCredentials] = useState<CredentialsDto | null>(null);
	const [busy, setBusy] = useState<string | null>(null);

	// Подсказки: пользователи, на которых недавно жаловались
	const offenders = useMemo(() => {
		const counts = new Map<string, number>();
		(recent.data?.pages.flat() ?? [])
			.filter((r) => !closed.has(r.id))
			.forEach((r) => counts.set(r.responderId, (counts.get(r.responderId) ?? 0) + 1));
		return Array.from(counts.entries())
			.sort((a, b) => b[1] - a[1])
			.slice(0, 8);
	}, [recent.data, closed]);
	const nameIds = useMemo(
		() => [...offenders.map(([id]) => id), ...(userReports.data ?? []).map((r) => r.reporterId)],
		[offenders, userReports.data],
	);
	const { data: names = {} } = useUserNames(nameIds);

	const open = (id: string) => {
		setCredentials(null);
		setQuery(id);
		setParams({ userId: id });
	};

	const submit = (e: FormEvent) => {
		e.preventDefault();
		const value = query.trim();
		// принимаем и ссылку на профиль вида /user/<id>
		const id = value.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i)?.[0] ?? value;
		if (!UUID_RE.test(id)) {
			setQueryError("Вставьте ID пользователя или ссылку на его профиль");
			return;
		}
		setQueryError(null);
		open(id);
	};

	const profile = target.data;
	const role: UserRole | undefined = credentials?.role ?? profile?.role;
	const label = profile ? `@${profile.nickname}` : "пользователь";
	const isSelf = !!me && me.id === userId;
	const canChangeRole = me?.role === "ADMIN" && !isSelf && role !== "ADMIN";
	const canModerate = !isSelf && role !== "ADMIN";

	const changeRole = async (newRole: "USER" | "MODERATOR") => {
		if (!userId || role === newRole) return;
		setBusy("role");
		try {
			const updated = await setUserRole(userId, newRole);
			setCredentials(updated);
			toast.success(newRole === "MODERATOR" ? `${label} теперь модератор` : `${label} больше не модератор`);
			// profile-service получает новую роль через Kafka
			setTimeout(() => queryClient.invalidateQueries({ queryKey: ["admin", "user", userId] }), 1500);
		} catch (err) {
			toast.error(errorMessage(err, "Не удалось изменить роль"));
		} finally {
			setBusy(null);
		}
	};

	const unban = async () => {
		if (!userId) return;
		const ok = await confirm({ title: `Разблокировать ${label}?`, confirmLabel: "Разблокировать" });
		if (!ok) return;
		setBusy("unban");
		try {
			await unbanUser(userId);
			setCredentials((c) => (c ? { ...c, isBanned: false } : c));
			toast.success(`${label} разблокирован`);
		} catch (err) {
			toast.error(errorMessage(err, "Не удалось разблокировать", { 404: "Пользователь не заблокирован" }));
		} finally {
			setBusy(null);
		}
	};

	return (
		<div className="animate-fade-in-up">
			<PageHeader
				eyebrow="Админ-панель"
				title="Пользователи"
				description="Роли и блокировки. Откройте пользователя по ID, ссылке на профиль или из жалобы."
			/>

			<form onSubmit={submit} className="mb-3 flex gap-2">
				<div className="relative flex-1">
					<Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
					<Input
						value={query}
						onChange={(e) => setQuery(e.target.value)}
						placeholder="ID пользователя или ссылка на профиль"
						aria-invalid={!!queryError}
						className="pl-10"
					/>
				</div>
				<Button type="submit">Открыть</Button>
			</form>
			{queryError && <p className="mb-3 text-sm text-destructive">{queryError}</p>}

			{offenders.length > 0 && (
				<div className="mb-6 flex flex-wrap items-center gap-2">
					<span className="text-xs text-muted-foreground">С жалобами:</span>
					{offenders.map(([id, count]) => (
						<button
							key={id}
							onClick={() => open(id)}
							className={cn(
								"inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors",
								id === userId ? "border-primary/50 bg-primary/10 text-primary" : "border-border hover:border-foreground/30",
							)}
						>
							{names[id] ? `@${names[id]}` : id.slice(0, 8)}
							<span className="rounded-full bg-destructive/20 px-1.5 text-[10px] font-bold text-destructive">{count}</span>
						</button>
					))}
				</div>
			)}

			{!userId ? (
				<Card>
					<EmptyState
						icon={<UsersRound />}
						title="Выберите пользователя"
						description="ID есть в адресе профиля: /user/…. Также сюда ведёт кнопка «Управление пользователем» в жалобе."
					/>
				</Card>
			) : target.isLoading ? (
				<Skeleton className="h-64 rounded-2xl" />
			) : !profile ? (
				<Card>
					<EmptyState
						icon={<UserRound />}
						title="Пользователь не найден"
						description={target.error ? errorMessage(target.error) : "Проверьте ID."}
					/>
				</Card>
			) : (
				<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
					<Card>
						<CardContent className="space-y-6 p-5 sm:p-6">
							<div className="flex items-center gap-4">
								<UserAvatar seed={profile.id} name={profile.nickname} size="lg" />
								<div className="min-w-0 flex-1">
									<p className="truncate font-display text-xl font-semibold">@{profile.nickname}</p>
									<p className="truncate text-sm text-muted-foreground">
										{[profile.name, profile.surname].filter(Boolean).join(" ") || "Имя не указано"}
									</p>
									<div className="mt-1.5 flex flex-wrap gap-1.5">
										{role && <Badge variant={role === "USER" ? "secondary" : "default"}>{ROLE_LABEL[role]}</Badge>}
										{credentials?.isBanned && <Badge variant="destructive">Заблокирован</Badge>}
									</div>
								</div>
								<Button asChild variant="secondary" size="icon" aria-label="Открыть профиль">
									<Link to={`/user/${profile.id}`}>
										<ExternalLink />
									</Link>
								</Button>
							</div>

							<dl className="grid grid-cols-2 gap-3 text-sm">
								<div className="rounded-xl bg-secondary/50 p-3">
									<dt className="text-xs text-muted-foreground">Возраст</dt>
									<dd className="font-medium">{profile.age ? formatAge(profile.age) : "—"}</dd>
								</div>
								<div className="rounded-xl bg-secondary/50 p-3">
									<dt className="text-xs text-muted-foreground">На сайте с</dt>
									<dd className="font-medium">{formatDate(profile.registrationDate)}</dd>
								</div>
								{credentials && (
									<div className="col-span-2 rounded-xl bg-secondary/50 p-3">
										<dt className="text-xs text-muted-foreground">Email</dt>
										<dd className="truncate font-medium">{credentials.email}</dd>
									</div>
								)}
							</dl>

							{canChangeRole && (
								<section className="space-y-2">
									<h3 className="text-sm font-semibold">Роль</h3>
									<div className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-secondary/50 p-1">
										{(["USER", "MODERATOR"] as const).map((r) => (
											<button
												key={r}
												onClick={() => changeRole(r)}
												disabled={busy === "role"}
												className={cn(
													"flex h-10 items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors",
													role === r ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
												)}
											>
												{r === "MODERATOR" ? <ShieldCheck className="size-4" /> : <UserRound className="size-4" />}
												{ROLE_LABEL[r]}
											</button>
										))}
									</div>
									<p className="text-xs text-muted-foreground">Модераторы разбирают жалобы и блокируют нарушителей.</p>
								</section>
							)}

							{canModerate ? (
								<section className="space-y-2">
									<h3 className="text-sm font-semibold">Блокировка</h3>
									<div className="flex flex-wrap gap-2">
										<Button variant="destructive" onClick={() => setBanTarget({ id: profile.id, name: label })}>
											<Ban />
											Заблокировать
										</Button>
										<Button variant="secondary" onClick={unban} loading={busy === "unban"}>
											<ShieldOff />
											Разблокировать
										</Button>
									</div>
								</section>
							) : (
								<p className="text-sm text-muted-foreground">
									{isSelf ? "Это ваш аккаунт." : "Администраторов нельзя блокировать или понижать."}
								</p>
							)}
						</CardContent>
					</Card>

					<Card>
						<CardHeader className="pb-3">
							<CardTitle>Жалобы на пользователя</CardTitle>
						</CardHeader>
						<CardContent className="pt-0">
							{userReports.isLoading ? (
								<Skeleton className="h-24 rounded-xl" />
							) : !userReports.data?.length ? (
								<EmptyState compact icon={<ShieldCheck />} title="Жалоб нет" />
							) : (
								<ul className="divide-y divide-border/60">
									{userReports.data.map((r) => (
										<li key={r.id}>
											<button
												onClick={() => setOpenReport(r.id)}
												className={cn(
													"flex w-full items-center gap-3 py-2.5 text-left text-sm transition-colors hover:text-primary",
													closed.has(r.id) && "opacity-55",
												)}
											>
												<span className="min-w-0 flex-1 truncate">
													от {names[r.reporterId] ? `@${names[r.reporterId]}` : "пользователя"}
												</span>
												{closed.has(r.id) && <Badge variant="secondary">Закрыта</Badge>}
												<Badge variant={r.violation === "FRAUD" ? "warning" : "destructive"}>
													{VIOLATIONS[r.violation]?.label ?? r.violation}
												</Badge>
											</button>
										</li>
									))}
								</ul>
							)}
						</CardContent>
					</Card>
				</div>
			)}

			<BanDialog
				user={banTarget}
				onClose={() => setBanTarget(null)}
				onBanned={() => setCredentials((c) => (c ? { ...c, isBanned: true } : c))}
			/>
			<ReportSheet
				reportId={openReport}
				closed={!!openReport && closed.has(openReport)}
				onClose={() => setOpenReport(null)}
				onResolved={(responderId) => {
					markClosed((userReports.data ?? []).filter((r) => r.responderId === responderId).map((r) => r.id));
					setOpenReport(null);
				}}
			/>
		</div>
	);
}
