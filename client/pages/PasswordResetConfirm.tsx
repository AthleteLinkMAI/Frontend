import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, CircleAlert, MailCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Callout } from "@/components/common/Callout";
import { Field } from "@/components/common/Field";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { useAuth } from "@/hooks/useAuth";
import { errorMessage } from "@/lib/errors";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Коды в auth-service — 6 символов из A–Z и 0–9
const normalizeCode = (value: string) => value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);

export default function PasswordResetConfirm() {
	const [params] = useSearchParams();
	const codeAlreadySent = !!(useLocation().state as { codeAlreadySent?: boolean } | null)?.codeAlreadySent;
	const emailFromLink = params.get("email") ?? "";
	const { confirmPasswordReset } = useAuth();
	const navigate = useNavigate();

	const [email, setEmail] = useState(emailFromLink);
	const [code, setCode] = useState("");
	const [submitted, setSubmitted] = useState(false);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const address = email.trim();
	const emailError = !address ? "Введите почту" : !EMAIL_RE.test(address) ? "Некорректный адрес почты" : null;
	const codeError = code.length !== 6 ? "Код состоит из 6 символов" : null;

	const submit = async (e: FormEvent) => {
		e.preventDefault();
		setSubmitted(true);
		setError(null);
		if (emailError || codeError) return;
		setLoading(true);
		try {
			await confirmPasswordReset(address, code);
			navigate("/login", {
				replace: true,
				state: {
					email: address,
					notice: `Новый пароль отправлен на ${address}. Войдите с ним и при желании смените его в настройках.`,
				},
			});
		} catch (err) {
			setError(
				errorMessage(err, "Не удалось сбросить пароль. Попробуйте позже.", {
					400: "Неверный или просроченный код",
					404: "Код не найден — запросите новый",
				}),
			);
			setLoading(false);
		}
	};

	return (
		<AuthLayout
			title="Введите код"
			description={
				emailFromLink ? (
					<>
						{codeAlreadySent ? "Код уже отправляли на" : "Мы отправили код на"}{" "}
						<span className="font-semibold text-foreground">{emailFromLink}</span>
					</>
				) : (
					"Укажите почту и код из письма."
				)
			}
			footer={
				<div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
					<Link to="/login" className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline">
						<ArrowLeft className="size-4" />
						Ко входу
					</Link>
					<Link to="/password-reset" state={{ email: address || undefined }} className="hover:text-foreground">
						Указать другую почту
					</Link>
				</div>
			}
		>
			<form onSubmit={submit} noValidate className="space-y-5">
				{codeAlreadySent && (
					<Callout variant="info" icon={<MailCheck />}>
						Прежний код ещё действует — новый придёт только после его истечения. Проверьте также папку «Спам».
					</Callout>
				)}

				{!emailFromLink && (
					<Field label="Почта" htmlFor="confirm-email" error={submitted ? emailError : null}>
						<Input
							id="confirm-email"
							type="email"
							autoComplete="email"
							value={email}
							aria-invalid={submitted && !!emailError}
							onChange={(e) => setEmail(e.target.value)}
						/>
					</Field>
				)}

				<Field label="Код из письма" htmlFor="confirm-code" error={submitted ? codeError : null} hint="6 латинских букв и цифр">
					<Input
						id="confirm-code"
						autoComplete="one-time-code"
						autoCapitalize="characters"
						spellCheck={false}
						autoFocus={!!emailFromLink}
						placeholder="A1B2C3"
						className="h-14 text-center font-mono text-xl uppercase tracking-[0.5em] placeholder:tracking-[0.5em]"
						value={code}
						aria-invalid={submitted && !!codeError}
						onChange={(e) => setCode(normalizeCode(e.target.value))}
					/>
				</Field>

				{error && (
					<Callout variant="destructive" icon={<CircleAlert />}>
						{error}
					</Callout>
				)}

				<Button type="submit" size="lg" className="w-full" loading={loading}>
					Сбросить пароль
				</Button>
			</form>
		</AuthLayout>
	);
}
