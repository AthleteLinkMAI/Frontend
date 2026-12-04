import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/apiClient";

export default function PasswordResetRequest() {
	const { sendPasswordResetCode } = useAuth();
	const navigate = useNavigate();
	const [email, setEmail] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [loading, setLoading] = useState(false);

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		setError(null);
		setLoading(true);
		const address = email.trim();
		const confirmUrl = `/password-reset/confirm?email=${encodeURIComponent(address)}`;
		try {
			await sendPasswordResetCode(address);
			navigate(confirmUrl);
		} catch (err) {
			if (err instanceof ApiError && err.status === 409) {
				// Код уже выдан и не использован — новый сервер не отправит, вводим прежний
				navigate(confirmUrl, { state: { codeAlreadySent: true } });
			} else if (err instanceof ApiError && err.status === 404) {
				setError("Пользователь с таким email не найден");
			} else if (err instanceof ApiError && err.status === 400) {
				setError("Некорректный email");
			} else {
				setError("Не удалось отправить код. Попробуйте позже.");
			}
		} finally {
			setLoading(false);
		}
	};

	return (
		<div className="min-h-screen bg-gradient-to-b from-black to-[#493D02] flex items-center justify-center px-4">
			<div className="w-full max-w-[572px] bg-black/50 border border-[#E0E0E0] p-10">
				<h1 className="text-white text-center text-2xl font-bold mb-8">
					Восстановление пароля
				</h1>
				<p className="text-white/60 text-sm text-center mb-6">
					Введите email — мы отправим на него код подтверждения.
				</p>
				<form onSubmit={handleSubmit} className="space-y-6">
					<div className="border border-[#212121] bg-black p-4">
						<label className="block text-white text-[10px] mb-2">
							Email
						</label>
						<input
							type="email"
							value={email}
							onChange={(e) => setEmail(e.target.value)}
							required
							className="w-full bg-transparent text-white outline-none"
						/>
					</div>
					{error && <p className="text-red-500 text-sm">{error}</p>}
					<button
						type="submit"
						disabled={loading}
						className="w-full h-16 bg-[#212121] text-white hover:bg-[#2a2a2a] disabled:opacity-50"
					>
						{loading ? "Отправка..." : "ОТПРАВИТЬ КОД"}
					</button>
				</form>
				<p className="text-center text-white/25 text-sm mt-6">
					<Link to="/login" className="hover:text-white/40">
						Вернуться ко входу
					</Link>
				</p>
			</div>
		</div>
	);
}
