import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { Check, CircleAlert } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Callout } from "@/components/common/Callout";
import { Field } from "@/components/common/Field";
import { PasswordInput } from "@/components/common/PasswordInput";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { FullScreenLoader } from "@/components/ProtectedRoute";
import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/apiClient";
import { errorMessage } from "@/lib/errors";
import { cn } from "@/lib/utils";

interface RegisterForm {
	nickname: string;
	name: string;
	surname: string;
	birthdate: string;
	email: string;
	password: string;
	confirm: string;
}

type Errors = Partial<Record<keyof RegisterForm, string>>;

const EMPTY: RegisterForm = { nickname: "", name: "", surname: "", birthdate: "", email: "", password: "", confirm: "" };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const today = () => new Date().toISOString().slice(0, 10);

function validate(form: RegisterForm): Errors {
	const errors: Errors = {};
	const nickname = form.nickname.trim();
	if (!nickname) errors.nickname = "Придумайте никнейм";
	else if (/\s/.test(nickname)) errors.nickname = "Без пробелов";
	else if (nickname.length < 3 || nickname.length > 30) errors.nickname = "От 3 до 30 символов";
	if (form.name.trim().length > 30) errors.name = "Не длиннее 30 символов";
	if (form.surname.trim().length > 30) errors.surname = "Не длиннее 30 символов";
	if (!form.birthdate) errors.birthdate = "Укажите дату рождения";
	else if (form.birthdate > today()) errors.birthdate = "Дата не может быть в будущем";
	else if (form.birthdate < "1900-01-01") errors.birthdate = "Проверьте год рождения";
	if (!form.email.trim()) errors.email = "Введите почту";
	else if (!EMAIL_RE.test(form.email.trim())) errors.email = "Некорректный адрес почты";
	if (form.password.length < 8) errors.password = "Не короче 8 символов";
	if (!form.confirm) errors.confirm = "Повторите пароль";
	else if (form.confirm !== form.password) errors.confirm = "Пароли не совпадают";
	return errors;
}

// Подсказка, а не требование: бэкенд проверяет только длину
function passwordStrength(password: string): { score: number; label: string } {
	if (!password) return { score: 0, label: "" };
	let score = password.length >= 8 ? 1 : 0;
	if (password.length >= 12) score++;
	if (/[a-zа-яё]/.test(password) && /[A-ZА-ЯЁ]/.test(password)) score++;
	if (/\d/.test(password) && /[^\p{L}\d]/u.test(password)) score++;
	const labels = ["Слишком короткий", "Слабый", "Неплохой", "Хороший", "Надёжный"];
	return { score, label: labels[score] };
}

const STRENGTH_COLORS = ["bg-destructive", "bg-destructive", "bg-warning", "bg-primary", "bg-success"];

export default function Register() {
	const { register, user, isLoading } = useAuth();
	const navigate = useNavigate();
	const [form, setForm] = useState(EMPTY);
	const [submitted, setSubmitted] = useState(false);
	const [submitting, setSubmitting] = useState(false);
	const [serverErrors, setServerErrors] = useState<Errors>({});
	const [error, setError] = useState<string | null>(null);

	if (isLoading) return <FullScreenLoader />;
	if (user && !submitting) return <Navigate to="/requests" replace />;

	const errors = validate(form);
	const shown = (key: keyof RegisterForm) => serverErrors[key] ?? (submitted ? errors[key] : undefined);
	const strength = passwordStrength(form.password);

	const set = (key: keyof RegisterForm) => (e: React.ChangeEvent<HTMLInputElement>) => {
		const value = e.target.value;
		setForm((prev) => ({ ...prev, [key]: value }));
		if (serverErrors[key]) setServerErrors((prev) => ({ ...prev, [key]: undefined }));
	};

	const submit = async (e: FormEvent) => {
		e.preventDefault();
		setSubmitted(true);
		setError(null);
		if (Object.keys(errors).length > 0) {
			document.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
			return;
		}
		setSubmitting(true);
		try {
			await register({
				nickname: form.nickname.trim(),
				name: form.name.trim() || null,
				surname: form.surname.trim() || null,
				email: form.email.trim(),
				password: form.password,
				birthdate: form.birthdate,
			});
			toast.success("Добро пожаловать в AthleteLink!", {
				description: "Подтвердите почту в настройках, чтобы защитить аккаунт.",
			});
			navigate("/requests", { replace: true });
		} catch (err) {
			const raw = err instanceof ApiError ? err.message ?? "" : "";
			const text = errorMessage(err, "Не удалось зарегистрироваться. Попробуйте ещё раз.");
			const field = /nickname/i.test(raw) ? "nickname" : /email/i.test(raw) ? "email" : null;
			if (field) {
				setServerErrors({ [field]: text });
				document.getElementById(`reg-${field}`)?.focus();
			} else {
				setError(text);
			}
			setSubmitting(false);
		}
	};

	return (
		<AuthLayout
			title="Создайте аккаунт"
			description="Пара минут — и можно искать первую игру."
			footer={
				<>
					Уже есть аккаунт?{" "}
					<Link to="/login" className="font-semibold text-primary hover:underline">
						Войти
					</Link>
				</>
			}
		>
			<form onSubmit={submit} noValidate className="space-y-4">
				<Field label="Никнейм" htmlFor="reg-nickname" error={shown("nickname")} hint="Его видят другие игроки, от 3 до 30 символов">
					<div className="relative">
						<span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground">@</span>
						<Input
							id="reg-nickname"
							className="pl-8"
							autoComplete="username"
							autoFocus
							maxLength={40}
							value={form.nickname}
							aria-invalid={!!shown("nickname")}
							onChange={set("nickname")}
						/>
					</div>
				</Field>

				<div className="grid gap-4 sm:grid-cols-2">
					<Field label="Имя" htmlFor="reg-name" optional error={shown("name")}>
						<Input
							id="reg-name"
							autoComplete="given-name"
							maxLength={40}
							value={form.name}
							aria-invalid={!!shown("name")}
							onChange={set("name")}
						/>
					</Field>
					<Field label="Фамилия" htmlFor="reg-surname" optional error={shown("surname")}>
						<Input
							id="reg-surname"
							autoComplete="family-name"
							maxLength={40}
							value={form.surname}
							aria-invalid={!!shown("surname")}
							onChange={set("surname")}
						/>
					</Field>
				</div>

				<Field label="Дата рождения" htmlFor="reg-birthdate" error={shown("birthdate")} hint="Другим игрокам виден только возраст">
					<Input
						id="reg-birthdate"
						type="date"
						autoComplete="bday"
						min="1900-01-01"
						max={today()}
						value={form.birthdate}
						aria-invalid={!!shown("birthdate")}
						onChange={set("birthdate")}
					/>
				</Field>

				<Field label="Почта" htmlFor="reg-email" error={shown("email")}>
					<Input
						id="reg-email"
						type="email"
						autoComplete="email"
						placeholder="you@example.com"
						value={form.email}
						aria-invalid={!!shown("email")}
						onChange={set("email")}
					/>
				</Field>

				<Field label="Пароль" htmlFor="reg-password" error={shown("password")}>
					<PasswordInput
						id="reg-password"
						autoComplete="new-password"
						value={form.password}
						aria-invalid={!!shown("password")}
						onChange={set("password")}
					/>
					{form.password && (
						<div className="flex items-center gap-3" aria-live="polite">
							<div className="grid flex-1 grid-cols-4 gap-1">
								{[1, 2, 3, 4].map((step) => (
									<span
										key={step}
										className={cn(
											"h-1 rounded-full transition-colors duration-300",
											strength.score >= step ? STRENGTH_COLORS[strength.score] : "bg-secondary",
										)}
									/>
								))}
							</div>
							<span className="w-28 text-right text-xs text-muted-foreground">{strength.label}</span>
						</div>
					)}
				</Field>

				<Field label="Повторите пароль" htmlFor="reg-confirm" error={shown("confirm")}>
					<div className="relative">
						<PasswordInput
							id="reg-confirm"
							autoComplete="new-password"
							value={form.confirm}
							aria-invalid={!!shown("confirm")}
							onChange={set("confirm")}
						/>
						{form.confirm && form.confirm === form.password && (
							<Check className="pointer-events-none absolute right-11 top-1/2 size-4 -translate-y-1/2 text-success" />
						)}
					</div>
				</Field>

				{error && (
					<Callout variant="destructive" icon={<CircleAlert />}>
						{error}
					</Callout>
				)}

				<Button type="submit" size="lg" className="w-full" loading={submitting}>
					Зарегистрироваться
				</Button>
			</form>
		</AuthLayout>
	);
}
