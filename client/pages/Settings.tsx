import { useEffect, useMemo, useState, type ComponentType, type FormEvent, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
	BadgeCheck,
	Check,
	Globe,
	KeyRound,
	Laptop,
	Lock,
	LogOut,
	Mail,
	MessageCircle,
	ShieldAlert,
	Smartphone,
	Trash2,
	UserRound,
	Users,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useConfirm } from "@/components/common/ConfirmProvider";
import { Field } from "@/components/common/Field";
import { PageHeader } from "@/components/common/PageHeader";
import { PasswordInput } from "@/components/common/PasswordInput";
import { Spinner } from "@/components/common/Spinner";
import { UserAvatar } from "@/components/common/UserAvatar";
import { ME_QUERY_KEY, useAuth, type MessagePolicy, type User } from "@/hooks/useAuth";
import {
	describeDevice,
	SESSIONS_QUERY_KEY,
	terminateAllSessions,
	terminateSession,
	useSessions,
	type Session,
} from "@/hooks/useSessions";
import { api } from "@/lib/apiClient";
import { isEmailVerified, rememberEmailVerified } from "@/lib/emailVerification";
import { errorMessage, isApiStatus } from "@/lib/errors";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

const SECTIONS = [
	{ id: "profile", label: "Профиль", icon: UserRound },
	{ id: "privacy", label: "Сообщения", icon: MessageCircle },
	{ id: "email", label: "Почта", icon: Mail },
	{ id: "password", label: "Пароль", icon: KeyRound },
	{ id: "sessions", label: "Устройства", icon: Laptop },
	{ id: "account", label: "Аккаунт", icon: ShieldAlert },
];

const POLICIES: { value: MessagePolicy; title: string; description: string; icon: ComponentType<{ className?: string }> }[] = [
	{ value: "EVERYBODY", title: "Все", description: "Написать может любой игрок", icon: Globe },
	{ value: "ONLY_FRIENDS", title: "Только друзья", description: "Сообщения только от друзей", icon: Users },
	{ value: "NO_ONE", title: "Никто", description: "Личные сообщения отключены", icon: Lock },
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Коды подтверждения в auth-service — 6 символов из A–Z и 0–9
const normalizeCode = (value: string) => value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
const today = () => new Date().toISOString().slice(0, 10);
const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

export default function Settings() {
	const { user } = useAuth();

	if (!user) {
		return (
			<div className="space-y-4">
				<Skeleton className="h-10 w-48" />
				<Skeleton className="h-72 rounded-2xl" />
			</div>
		);
	}

	return (
		<div className="animate-fade-in-up">
			<PageHeader title="Настройки" description="Профиль, приватность и безопасность аккаунта." />
			<div className="grid gap-6 lg:grid-cols-[190px_minmax(0,1fr)]">
				<nav aria-label="Разделы настроек" className="hidden lg:block">
					<ul className="sticky top-24 space-y-1">
						{SECTIONS.map((section) => (
							<li key={section.id}>
								<button
									type="button"
									onClick={() => scrollTo(section.id)}
									className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
								>
									<section.icon className="size-4" />
									{section.label}
								</button>
							</li>
						))}
					</ul>
				</nav>
				<div className="min-w-0 space-y-6">
					<ProfileSection user={user} />
					<PrivacySection user={user} />
					<EmailSection user={user} />
					<PasswordSection />
					<SessionsSection />
					<AccountSection />
				</div>
			</div>
		</div>
	);
}

interface SettingsCardProps {
	id: string;
	icon: ComponentType<{ className?: string }>;
	title: string;
	description?: ReactNode;
	danger?: boolean;
	children: ReactNode;
}

function SettingsCard({ id, icon: Icon, title, description, danger, children }: SettingsCardProps) {
	return (
		<section
			id={id}
			aria-labelledby={`${id}-title`}
			className={cn("surface scroll-mt-24 p-5 sm:p-6", danger && "border-destructive/25")}
		>
			<div className="mb-5 flex items-start gap-3">
				<span
					className={cn(
						"flex size-10 shrink-0 items-center justify-center rounded-xl border",
						danger ? "border-destructive/30 bg-destructive/10 text-destructive" : "border-primary/20 bg-primary/10 text-primary",
					)}
				>
					<Icon className="size-5" />
				</span>
				<div>
					<h2 id={`${id}-title`} className="font-display text-lg font-semibold leading-tight">
						{title}
					</h2>
					{description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
				</div>
			</div>
			{children}
		</section>
	);
}

interface ProfileForm {
	nickname: string;
	name: string;
	surname: string;
	birthdate: string;
}

function validateProfile(form: ProfileForm) {
	const errors: Partial<Record<keyof ProfileForm, string>> = {};
	const nickname = form.nickname.trim();
	if (nickname.length < 3 || nickname.length > 30) errors.nickname = "Никнейм — от 3 до 30 символов";
	else if (/\s/.test(nickname)) errors.nickname = "Без пробелов";
	if (form.name.trim().length > 30) errors.name = "Не длиннее 30 символов";
	if (form.surname.trim().length > 30) errors.surname = "Не длиннее 30 символов";
	if (!form.birthdate) errors.birthdate = "Укажите дату рождения";
	else if (form.birthdate > today()) errors.birthdate = "Дата рождения не может быть в будущем";
	else if (form.birthdate < "1900-01-01") errors.birthdate = "Проверьте год рождения";
	return errors;
}

function ProfileSection({ user }: { user: User }) {
	const { updateUser } = useAuth();
	const initial = useMemo<ProfileForm>(
		() => ({
			nickname: user.nickname ?? "",
			name: user.name ?? "",
			surname: user.surname ?? "",
			birthdate: (user.birthdate ?? "").slice(0, 10),
		}),
		[user.nickname, user.name, user.surname, user.birthdate],
	);
	const [form, setForm] = useState(initial);
	const [submitted, setSubmitted] = useState(false);
	const [saving, setSaving] = useState(false);

	useEffect(() => setForm(initial), [initial]);

	const set = (patch: Partial<ProfileForm>) => setForm((prev) => ({ ...prev, ...patch }));
	const errors = validateProfile(form);
	const shown = (key: keyof ProfileForm) => (submitted ? errors[key] : undefined);
	const dirty = (Object.keys(initial) as (keyof ProfileForm)[]).some((key) => form[key].trim() !== initial[key].trim());
	const previewName = [form.name.trim(), form.surname.trim()].filter(Boolean).join(" ");

	const save = async (e: FormEvent) => {
		e.preventDefault();
		setSubmitted(true);
		if (Object.keys(errors).length > 0) return;
		setSaving(true);
		try {
			await updateUser(form.nickname.trim(), form.name.trim() || null, form.surname.trim() || null, form.birthdate);
			toast.success("Профиль сохранён");
			setSubmitted(false);
		} catch (err) {
			toast.error("Не удалось сохранить профиль", {
				description: errorMessage(err, undefined, { 409: "Этот никнейм уже занят" }),
			});
		} finally {
			setSaving(false);
		}
	};

	return (
		<SettingsCard id="profile" icon={UserRound} title="Профиль" description="Так вас видят другие игроки.">
			<form onSubmit={save} noValidate className="space-y-5">
				<div className="flex items-center gap-4 rounded-xl border border-border bg-secondary/30 p-3">
					<UserAvatar seed={user.id} name={form.nickname.trim() || user.nickname} size="lg" />
					<div className="min-w-0">
						<p className="truncate font-semibold">{previewName || `@${form.nickname.trim() || user.nickname}`}</p>
						<p className="truncate text-sm text-muted-foreground">@{form.nickname.trim() || user.nickname}</p>
					</div>
				</div>

				<Field label="Никнейм" htmlFor="settings-nickname" error={shown("nickname")} hint="От 3 до 30 символов, виден всем игрокам">
					<div className="relative">
						<span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground">@</span>
						<Input
							id="settings-nickname"
							className="pl-8"
							value={form.nickname}
							maxLength={40}
							autoComplete="username"
							aria-invalid={!!shown("nickname")}
							onChange={(e) => set({ nickname: e.target.value })}
						/>
					</div>
				</Field>

				<div className="grid gap-4 sm:grid-cols-2">
					<Field label="Имя" htmlFor="settings-name" optional error={shown("name")}>
						<Input
							id="settings-name"
							value={form.name}
							maxLength={40}
							autoComplete="given-name"
							aria-invalid={!!shown("name")}
							onChange={(e) => set({ name: e.target.value })}
						/>
					</Field>
					<Field label="Фамилия" htmlFor="settings-surname" optional error={shown("surname")}>
						<Input
							id="settings-surname"
							value={form.surname}
							maxLength={40}
							autoComplete="family-name"
							aria-invalid={!!shown("surname")}
							onChange={(e) => set({ surname: e.target.value })}
						/>
					</Field>
				</div>

				<Field label="Дата рождения" htmlFor="settings-birthdate" error={shown("birthdate")} hint="В профиле показывается только возраст">
					<Input
						id="settings-birthdate"
						type="date"
						className="sm:max-w-[240px]"
						value={form.birthdate}
						min="1900-01-01"
						max={today()}
						aria-invalid={!!shown("birthdate")}
						onChange={(e) => set({ birthdate: e.target.value })}
					/>
				</Field>

				<div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
					{dirty && (
						<Button
							type="button"
							variant="ghost"
							onClick={() => {
								setForm(initial);
								setSubmitted(false);
							}}
						>
							Отменить
						</Button>
					)}
					<Button type="submit" loading={saving} disabled={!dirty}>
						Сохранить изменения
					</Button>
				</div>
			</form>
		</SettingsCard>
	);
}

function PrivacySection({ user }: { user: User }) {
	const { updateUser } = useAuth();
	const [saving, setSaving] = useState<MessagePolicy | null>(null);

	const change = async (policy: MessagePolicy) => {
		if (policy === user.messagePolicy || saving) return;
		setSaving(policy);
		try {
			await updateUser(user.nickname, user.name, user.surname, (user.birthdate ?? "").slice(0, 10), policy);
			toast.success("Настройка сохранена");
		} catch (err) {
			toast.error("Не удалось сохранить настройку", { description: errorMessage(err) });
		} finally {
			setSaving(null);
		}
	};

	return (
		<SettingsCard
			id="privacy"
			icon={MessageCircle}
			title="Личные сообщения"
			description="Кто может писать вам в личку. Чаты игр эта настройка не затрагивает."
		>
			<div role="radiogroup" aria-label="Кто может писать в личные сообщения" className="grid gap-2 sm:grid-cols-3">
				{POLICIES.map((policy) => {
					const active = (saving ?? user.messagePolicy) === policy.value;
					return (
						<button
							key={policy.value}
							type="button"
							role="radio"
							aria-checked={active}
							disabled={!!saving}
							onClick={() => change(policy.value)}
							className={cn(
								"relative flex flex-col items-start gap-1.5 rounded-xl border p-4 text-left transition-all duration-200 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-wait",
								active
									? "border-primary/60 bg-primary/10 shadow-[0_0_0_1px_hsl(var(--primary)/0.3)]"
									: "border-border bg-secondary/30 hover:border-foreground/25 hover:bg-secondary/60",
							)}
						>
							<policy.icon className={cn("size-5", active ? "text-primary" : "text-muted-foreground")} />
							<span className="font-semibold">{policy.title}</span>
							<span className="text-xs text-muted-foreground">{policy.description}</span>
							{saving === policy.value ? (
								<Spinner className="absolute right-3 top-3 size-4" />
							) : (
								active && <Check className="absolute right-3 top-3 size-4 text-primary" />
							)}
						</button>
					);
				})}
			</div>
		</SettingsCard>
	);
}

function EmailSection({ user }: { user: User }) {
	const { changeEmail } = useAuth();
	const queryClient = useQueryClient();
	const [verifiedHere, setVerifiedHere] = useState(false);
	const verified = verifiedHere || isEmailVerified(user.id, user.isVerified);
	const [codeSent, setCodeSent] = useState(false);
	const [code, setCode] = useState("");
	const [sending, setSending] = useState(false);
	const [verifying, setVerifying] = useState(false);
	const [editing, setEditing] = useState(false);
	const [email, setEmail] = useState(user.email);
	const [savingEmail, setSavingEmail] = useState(false);
	const emailError = email.trim() && !EMAIL_RE.test(email.trim()) ? "Некорректный адрес почты" : null;

	const sendCode = async () => {
		setSending(true);
		try {
			await api.post<void>("verification/send-email-verification-code");
			setCodeSent(true);
			toast.success("Код отправлен", { description: `Проверьте почту ${user.email}` });
		} catch (err) {
			if (isApiStatus(err, 409)) {
				setCodeSent(true);
				toast.info("Код уже отправлен", { description: "Проверьте почту — письмо могло попасть в спам." });
			} else if (isApiStatus(err, 400)) {
				rememberEmailVerified(user.id);
				setVerifiedHere(true);
				toast.info("Почта уже подтверждена");
			} else {
				toast.error("Не удалось отправить код", { description: errorMessage(err) });
			}
		} finally {
			setSending(false);
		}
	};

	const verify = async (e: FormEvent) => {
		e.preventDefault();
		if (code.length !== 6) return;
		setVerifying(true);
		try {
			await api.post<void>("verification/email", code);
			rememberEmailVerified(user.id);
			setVerifiedHere(true);
			toast.success("Почта подтверждена");
			setCodeSent(false);
			setCode("");
		} catch (err) {
			toast.error("Не удалось подтвердить почту", {
				description: errorMessage(err, undefined, { 400: "Неверный или устаревший код", 404: "Сначала запросите код" }),
			});
		} finally {
			setVerifying(false);
		}
	};

	const saveEmail = async (e: FormEvent) => {
		e.preventDefault();
		const next = email.trim();
		if (!next || emailError || next === user.email) return;
		setSavingEmail(true);
		try {
			await changeEmail(next);
			// profile-service узнаёт о новой почте через Kafka с задержкой — обновляем кэш сразу
			rememberEmailVerified(user.id, false);
			setVerifiedHere(false);
			queryClient.setQueryData<User | null>(ME_QUERY_KEY, (prev) => (prev ? { ...prev, email: next, isVerified: false } : prev));
			toast.success("Почта изменена", { description: "Используйте новый адрес для входа и подтвердите его." });
			setEditing(false);
		} catch (err) {
			toast.error("Не удалось изменить почту", {
				description: errorMessage(err, undefined, { 409: "Эта почта уже привязана к другому аккаунту", 400: "Некорректный адрес почты" }),
			});
		} finally {
			setSavingEmail(false);
		}
	};

	return (
		<SettingsCard id="email" icon={Mail} title="Почта" description="Используется для входа и восстановления пароля.">
			<div className="space-y-4">
				<div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-secondary/30 p-3">
					<div className="min-w-0">
						<p className="truncate font-medium">{user.email}</p>
						<p className="mt-1">
							{verified ? (
								<Badge variant="success">
									<BadgeCheck />
									Подтверждена
								</Badge>
							) : (
								<Badge variant="warning">Не подтверждена</Badge>
							)}
						</p>
					</div>
					<div className="flex flex-wrap gap-2">
						{!verified && (
							<Button variant="secondary" size="sm" onClick={sendCode} loading={sending}>
								{codeSent ? "Отправить код ещё раз" : "Подтвердить почту"}
							</Button>
						)}
						{!editing && (
							<Button
								variant="ghost"
								size="sm"
								onClick={() => {
									setEmail(user.email);
									setEditing(true);
								}}
							>
								Изменить
							</Button>
						)}
					</div>
				</div>

				{codeSent && !verified && (
					<form onSubmit={verify} className="flex flex-col gap-2 sm:flex-row sm:items-end">
						<Field label="Код из письма" htmlFor="email-code" className="flex-1" hint="6 латинских букв и цифр, действует ограниченное время">
							<Input
								id="email-code"
								autoComplete="one-time-code"
								autoCapitalize="characters"
								spellCheck={false}
								placeholder="A1B2C3"
								className="font-mono uppercase tracking-[0.4em] placeholder:tracking-[0.4em]"
								value={code}
								onChange={(e) => setCode(normalizeCode(e.target.value))}
							/>
						</Field>
						<Button type="submit" className="h-11 sm:mb-6" loading={verifying} disabled={code.length !== 6}>
							Подтвердить
						</Button>
					</form>
				)}

				{editing && (
					<form onSubmit={saveEmail} noValidate className="space-y-3">
						<Field label="Новая почта" htmlFor="email-new" error={emailError}>
							<Input
								id="email-new"
								type="email"
								autoComplete="email"
								value={email}
								aria-invalid={!!emailError}
								onChange={(e) => setEmail(e.target.value)}
							/>
						</Field>
						<div className="flex justify-end gap-2">
							<Button type="button" variant="ghost" onClick={() => setEditing(false)}>
								Отменить
							</Button>
							<Button
								type="submit"
								loading={savingEmail}
								disabled={!email.trim() || !!emailError || email.trim() === user.email}
							>
								Сохранить почту
							</Button>
						</div>
					</form>
				)}
			</div>
		</SettingsCard>
	);
}

function PasswordSection() {
	const { changePassword } = useAuth();
	const [current, setCurrent] = useState("");
	const [next, setNext] = useState("");
	const [submitted, setSubmitted] = useState(false);
	const [saving, setSaving] = useState(false);

	const rules = [
		{ ok: next.length >= 8, label: "Не короче 8 символов" },
		{ ok: next.length > 0 && next !== current, label: "Отличается от текущего" },
	];
	const currentError = submitted && !current ? "Введите текущий пароль" : null;
	const valid = !!current && rules.every((r) => r.ok);

	const save = async (e: FormEvent) => {
		e.preventDefault();
		setSubmitted(true);
		if (!valid) return;
		setSaving(true);
		try {
			await changePassword(current, next);
			toast.success("Пароль изменён");
			setCurrent("");
			setNext("");
			setSubmitted(false);
		} catch (err) {
			toast.error("Не удалось изменить пароль", {
				description: errorMessage(err, undefined, { 403: "Текущий пароль указан неверно" }),
			});
		} finally {
			setSaving(false);
		}
	};

	return (
		<SettingsCard id="password" icon={KeyRound} title="Пароль" description="Придумайте надёжный пароль, который вы не используете на других сайтах.">
			<form onSubmit={save} noValidate className="space-y-4">
				<div className="grid gap-4 sm:grid-cols-2">
					<Field label="Текущий пароль" htmlFor="password-current" error={currentError}>
						<PasswordInput
							id="password-current"
							autoComplete="current-password"
							value={current}
							aria-invalid={!!currentError}
							onChange={(e) => setCurrent(e.target.value)}
						/>
					</Field>
					<Field label="Новый пароль" htmlFor="password-new">
						<PasswordInput
							id="password-new"
							autoComplete="new-password"
							value={next}
							aria-invalid={submitted && !rules.every((r) => r.ok)}
							onChange={(e) => setNext(e.target.value)}
						/>
					</Field>
				</div>
				<ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs">
					{rules.map((rule) => (
						<li
							key={rule.label}
							className={cn(
								"flex items-center gap-1.5",
								rule.ok ? "text-success" : submitted ? "text-destructive" : "text-muted-foreground",
							)}
						>
							<Check className={cn("size-3.5", !rule.ok && "opacity-40")} />
							{rule.label}
						</li>
					))}
				</ul>
				<div className="flex justify-end border-t border-border pt-4">
					<Button type="submit" loading={saving} disabled={!current && !next}>
						Изменить пароль
					</Button>
				</div>
			</form>
		</SettingsCard>
	);
}

function SessionsSection() {
	const sessions = useSessions();
	const queryClient = useQueryClient();
	const confirm = useConfirm();
	const [busy, setBusy] = useState<string | null>(null);

	const list = useMemo(
		() => [...(sessions.data ?? [])].sort((a, b) => new Date(b.lastUsed).getTime() - new Date(a.lastUsed).getTime()),
		[sessions.data],
	);
	// Сервер не сообщает, какой сеанс текущий, — узнаём его по браузеру
	const currentId = useMemo(
		() => (typeof navigator === "undefined" ? undefined : list.find((s) => s.userAgent === navigator.userAgent)?.sessionId),
		[list],
	);

	const end = async (session: Session) => {
		const ok = await confirm({
			title: "Завершить сеанс?",
			description: "На этом устройстве понадобится войти заново.",
			confirmLabel: "Завершить",
			destructive: true,
		});
		if (!ok) return;
		setBusy(session.sessionId);
		try {
			await terminateSession(session.sessionId);
			toast.success("Сеанс завершён");
			await queryClient.invalidateQueries({ queryKey: SESSIONS_QUERY_KEY });
		} catch (err) {
			toast.error("Не удалось завершить сеанс", { description: errorMessage(err, undefined, { 404: "Сеанс уже завершён" }) });
		} finally {
			setBusy(null);
		}
	};

	const endAll = async () => {
		const ok = await confirm({
			title: "Выйти на всех устройствах?",
			description: "Завершатся все сеансы, включая этот, — понадобится войти заново.",
			confirmLabel: "Выйти везде",
			destructive: true,
		});
		if (!ok) return;
		setBusy("all");
		try {
			await terminateAllSessions();
			toast.success("Вы вышли на всех устройствах");
			window.dispatchEvent(new Event("auth:logout"));
		} catch (err) {
			toast.error("Не удалось завершить сеансы", { description: errorMessage(err) });
			setBusy(null);
		}
	};

	return (
		<SettingsCard id="sessions" icon={Laptop} title="Устройства" description="Где выполнен вход в ваш аккаунт.">
			{sessions.isPending ? (
				<div className="space-y-2">
					<Skeleton className="h-16" />
					<Skeleton className="h-16" />
				</div>
			) : sessions.isError ? (
				<p className="text-sm text-muted-foreground">{errorMessage(sessions.error)}</p>
			) : (
				<ul className="space-y-2">
					{list.map((session) => {
						const device = describeDevice(session.userAgent);
						const current = session.sessionId === currentId;
						const Icon = device.mobile ? Smartphone : Laptop;
						return (
							<li
								key={session.sessionId}
								className={cn(
									"flex items-center gap-3 rounded-xl border p-3",
									current ? "border-primary/40 bg-primary/[0.06]" : "border-border bg-secondary/30",
								)}
							>
								<span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-background/60 text-muted-foreground">
									<Icon className="size-5" />
								</span>
								<div className="min-w-0 flex-1">
									<p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
										{device.browser}
										{device.system && <span className="font-normal text-muted-foreground">· {device.system}</span>}
										{current && <Badge className="py-0 text-[10px]">Это устройство</Badge>}
									</p>
									<p className="flex flex-wrap gap-x-2 text-xs text-muted-foreground">
										<span>Активность: {formatDateTime(session.lastUsed)}</span>
										{session.ipAddress && <span>IP {session.ipAddress}</span>}
									</p>
								</div>
								{!current && (
									<Button
										variant="ghost"
										size="sm"
										className="shrink-0 px-2.5 text-muted-foreground hover:text-destructive sm:px-3"
										aria-label="Завершить сеанс"
										title="Завершить сеанс"
										onClick={() => end(session)}
										loading={busy === session.sessionId}
									>
										{busy !== session.sessionId && <LogOut className="sm:hidden" />}
										<span className="hidden sm:inline">Завершить</span>
									</Button>
								)}
							</li>
						);
					})}
				</ul>
			)}
			<div className="mt-4 flex justify-end border-t border-border pt-4">
				<Button variant="destructive-outline" onClick={endAll} loading={busy === "all"}>
					<LogOut />
					Выйти на всех устройствах
				</Button>
			</div>
		</SettingsCard>
	);
}

function AccountSection() {
	const { logoutUser, deleteUser } = useAuth();
	const confirm = useConfirm();
	const [busy, setBusy] = useState<"logout" | "delete" | null>(null);

	const logout = async () => {
		if (!(await confirm({ title: "Выйти из аккаунта?", confirmLabel: "Выйти" }))) return;
		setBusy("logout");
		await logoutUser();
	};

	const remove = async () => {
		const ok = await confirm({
			title: "Удалить аккаунт навсегда?",
			description: "Профиль, рейтинг и история игр будут удалены без возможности восстановления.",
			confirmLabel: "Удалить аккаунт",
			destructive: true,
		});
		if (!ok) return;
		setBusy("delete");
		try {
			await deleteUser();
			toast.success("Аккаунт удалён");
		} catch (err) {
			toast.error("Не удалось удалить аккаунт", { description: errorMessage(err) });
			setBusy(null);
		}
	};

	return (
		<SettingsCard id="account" icon={ShieldAlert} danger title="Аккаунт" description="Выход и удаление аккаунта.">
			<div className="divide-y divide-border">
				<div className="flex flex-wrap items-center justify-between gap-3 pb-4">
					<div>
						<p className="text-sm font-semibold">Выйти из аккаунта</p>
						<p className="text-sm text-muted-foreground">Завершить сеанс на этом устройстве.</p>
					</div>
					<Button variant="secondary" onClick={logout} loading={busy === "logout"}>
						<LogOut />
						Выйти
					</Button>
				</div>
				<div className="flex flex-wrap items-center justify-between gap-3 pt-4">
					<div>
						<p className="text-sm font-semibold text-destructive">Удалить аккаунт</p>
						<p className="text-sm text-muted-foreground">Действие необратимо.</p>
					</div>
					<Button variant="destructive-outline" onClick={remove} loading={busy === "delete"}>
						<Trash2 />
						Удалить
					</Button>
				</div>
			</div>
		</SettingsCard>
	);
}
