import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { CircleAlert, MailCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Callout } from "@/components/common/Callout";
import { Field } from "@/components/common/Field";
import { PasswordInput } from "@/components/common/PasswordInput";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { FullScreenLoader } from "@/components/ProtectedRoute";
import { useAuth } from "@/hooks/useAuth";
import { errorMessage } from "@/lib/errors";

interface LoginState {
	from?: string;
	notice?: string;
	email?: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const WRONG_CREDENTIALS = "Неверная почта или пароль";

// Возвращаемся только на внутренние страницы приложения
const safeRedirect = (from?: string) => (from && from.startsWith("/") && !from.startsWith("//") ? from : "/requests");

export default function Login() {
	const { login, user, isLoading } = useAuth();
	const navigate = useNavigate();
	const state = (useLocation().state as LoginState | null) ?? {};
	const redirectTo = safeRedirect(state.from);

	const [email, setEmail] = useState(state.email ?? "");
	const [password, setPassword] = useState("");
	const [submitted, setSubmitted] = useState(false);
	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);

	if (isLoading) return <FullScreenLoader />;
	if (user && !submitting) return <Navigate to={redirectTo} replace />;

	const emailError = !email.trim() ? "Введите почту" : !EMAIL_RE.test(email.trim()) ? "Некорректный адрес почты" : null;
	const passwordError = !password ? "Введите пароль" : null;

	const submit = async (e: FormEvent) => {
		e.preventDefault();
		setSubmitted(true);
		setError(null);
		if (emailError || passwordError) return;
		setSubmitting(true);
		try {
			await login(email.trim(), password);
			navigate(redirectTo, { replace: true });
		} catch (err) {
			setError(errorMessage(err, "Не удалось войти. Попробуйте ещё раз.", { 401: WRONG_CREDENTIALS, 404: WRONG_CREDENTIALS }));
			setSubmitting(false);
		}
	};

	return (
		<AuthLayout
			title="Вход в AthleteLink"
			description={state.from ? "Войдите, чтобы продолжить." : "Рады видеть вас снова!"}
			footer={
				<>
					Нет аккаунта?{" "}
					<Link to="/register" className="font-semibold text-primary hover:underline">
						Зарегистрироваться
					</Link>
				</>
			}
		>
			<form onSubmit={submit} noValidate className="space-y-5">
				{state.notice && (
					<Callout variant="success" icon={<MailCheck />}>
						{state.notice}
					</Callout>
				)}

				<Field label="Почта" htmlFor="login-email" error={submitted ? emailError : null}>
					<Input
						id="login-email"
						type="email"
						autoComplete="email"
						autoFocus={!state.email}
						placeholder="you@example.com"
						value={email}
						aria-invalid={submitted && !!emailError}
						onChange={(e) => setEmail(e.target.value)}
					/>
				</Field>

				<div className="space-y-2">
					<div className="flex items-baseline justify-between gap-3">
						<label htmlFor="login-password" className="text-sm font-semibold">
							Пароль
						</label>
						<Link
							to="/password-reset"
							state={{ email: email.trim() || undefined }}
							className="text-xs font-medium text-muted-foreground transition-colors hover:text-primary"
						>
							Забыли пароль?
						</Link>
					</div>
					<PasswordInput
						id="login-password"
						autoComplete="current-password"
						autoFocus={!!state.email}
						value={password}
						aria-invalid={submitted && !!passwordError}
						onChange={(e) => setPassword(e.target.value)}
					/>
					{submitted && passwordError && (
						<p role="alert" className="flex items-center gap-1.5 text-xs font-medium text-destructive">
							<CircleAlert className="size-3.5" />
							{passwordError}
						</p>
					)}
				</div>

				{error && (
					<Callout variant="destructive" icon={<CircleAlert />}>
						{error}
					</Callout>
				)}

				<Button type="submit" size="lg" className="w-full" loading={submitting}>
					Войти
				</Button>
			</form>
		</AuthLayout>
	);
}
