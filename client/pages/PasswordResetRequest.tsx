import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, CircleAlert, Info } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Callout } from "@/components/common/Callout";
import { Field } from "@/components/common/Field";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { useAuth } from "@/hooks/useAuth";
import { errorMessage, isApiStatus } from "@/lib/errors";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function PasswordResetRequest() {
	const { sendPasswordResetCode } = useAuth();
	const navigate = useNavigate();
	const initialEmail = (useLocation().state as { email?: string } | null)?.email ?? "";
	const [email, setEmail] = useState(initialEmail);
	const [submitted, setSubmitted] = useState(false);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const address = email.trim();
	const emailError = !address ? "Введите почту" : !EMAIL_RE.test(address) ? "Некорректный адрес почты" : null;

	const submit = async (e: FormEvent) => {
		e.preventDefault();
		setSubmitted(true);
		setError(null);
		if (emailError) return;
		setLoading(true);
		const confirmUrl = `/password-reset/confirm?email=${encodeURIComponent(address)}`;
		try {
			await sendPasswordResetCode(address);
			navigate(confirmUrl);
		} catch (err) {
			if (isApiStatus(err, 409)) {
				// Прежний код ещё действует — новый сервер не отправит
				navigate(confirmUrl, { state: { codeAlreadySent: true } });
				return;
			}
			setError(
				errorMessage(err, "Не удалось отправить код. Попробуйте позже.", {
					404: "Аккаунт с такой почтой не найден",
					400: "Некорректный адрес почты",
				}),
			);
			setLoading(false);
		}
	};

	return (
		<AuthLayout
			title="Восстановление пароля"
			description="Пришлём на почту код подтверждения. После проверки кода новый пароль придёт письмом."
			footer={
				<Link to="/login" className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline">
					<ArrowLeft className="size-4" />
					Вернуться ко входу
				</Link>
			}
		>
			<form onSubmit={submit} noValidate className="space-y-5">
				<Field label="Почта аккаунта" htmlFor="reset-email" error={submitted ? emailError : null}>
					<Input
						id="reset-email"
						type="email"
						autoComplete="email"
						autoFocus
						placeholder="you@example.com"
						value={email}
						aria-invalid={submitted && !!emailError}
						onChange={(e) => setEmail(e.target.value)}
					/>
				</Field>

				<Callout variant="muted" icon={<Info />}>
					Сменить присланный пароль на свой можно в настройках после входа.
				</Callout>

				{error && (
					<Callout variant="destructive" icon={<CircleAlert />}>
						{error}
					</Callout>
				)}

				<Button type="submit" size="lg" className="w-full" loading={loading}>
					Отправить код
				</Button>
			</form>
		</AuthLayout>
	);
}
