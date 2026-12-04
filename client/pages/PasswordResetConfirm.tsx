import { useState } from "react";
import { useNavigate, useSearchParams, useLocation, Link } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/apiClient";

export default function PasswordResetConfirm() {
	const [params] = useSearchParams();
	const location = useLocation();
	const emailFromLink = params.get("email") || "";
	const codeAlreadySent = !!(location.state as { codeAlreadySent?: boolean } | null)
		?.codeAlreadySent;
	const { confirmPasswordReset } = useAuth();
	const navigate = useNavigate();

	const [email, setEmail] = useState(emailFromLink);
	const [code, setCode] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [loading, setLoading] = useState(false);

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		setError(null);
		setLoading(true);
		try {
			await confirmPasswordReset(email.trim(), code.trim());
			navigate("/login", {
				replace: true,
				state: { notice: "Новый пароль отправлен на вашу почту" },
			});
		} catch (err) {
			if (err instanceof ApiError && err.status === 400) {
				setError("Неверный или просроченный код. Если код просрочен — запросите новый.");
			} else if (err instanceof ApiError && err.status === 404) {
				setError("Код не найден — запросите новый");
			} else {
				setError("Не удалось сбросить пароль. Попробуйте позже.");
			}
		} finally {
			setLoading(false);
		}
	};

	return (
		<div className="min-h-screen bg-gradient-to-b from-black to-[#493D02] flex items-center justify-center px-4">
			<div className="w-full max-w-[572px] bg-black/50 border border-[#E0E0E0] p-10">
				<h1 className="text-white text-center text-2xl font-bold mb-8">
					Код подтверждения
				</h1>
				<p className="text-white/60 text-sm text-center mb-6">
					{codeAlreadySent
						? "Код уже был отправлен ранее — проверьте почту"
						: "Мы отправили код на вашу почту"}
					{emailFromLink && ` ${emailFromLink}`}
				</p>
				<form onSubmit={handleSubmit} className="space-y-6">
					{!emailFromLink && (
						<input
							type="email"
							placeholder="Email"
							value={email}
							onChange={(e) => setEmail(e.target.value)}
							required
							className="w-full h-14 bg-black border border-[#212121] text-white px-4 outline-none"
						/>
					)}
					<input
						type="text"
						placeholder="Код из письма"
						value={code}
						onChange={(e) => setCode(e.target.value.toUpperCase())}
						required
						minLength={6}
						maxLength={6}
						autoComplete="one-time-code"
						className="w-full h-14 bg-black border border-[#212121] text-white px-4 outline-none tracking-[0.3em] placeholder:tracking-normal"
					/>
					{error && <p className="text-red-500 text-sm">{error}</p>}
					<button
						type="submit"
						disabled={loading}
						className="w-full h-16 bg-[#212121] text-white hover:bg-[#2a2a2a] disabled:opacity-50"
					>
						{loading ? "Проверка..." : "ПОДТВЕРДИТЬ"}
					</button>
				</form>
				<p className="text-center text-white/25 text-sm mt-6">
					<Link to="/password-reset" className="hover:text-white/40">
						Отправить код ещё раз
					</Link>
					{" · "}
					<Link to="/login" className="hover:text-white/40">
						Ко входу
					</Link>
				</p>
			</div>
		</div>
	);
}
