import { useLocation, useNavigate } from "react-router-dom";
import { Gamepad2, ShieldCheck } from "lucide-react";

import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";
import { adminNavFor, isStaffRole } from "./nav";

const LAST_PLAYER_PATH = "al:last-player-path";
const LAST_ADMIN_PATH = "al:last-admin-path";

export const isAdminPath = (pathname: string) => pathname === "/admin" || pathname.startsWith("/admin/");

// Запоминаем, где пользователь был в каждом режиме, чтобы переключатель возвращал туда же
export function rememberModePath(pathname: string, search: string) {
	try {
		sessionStorage.setItem(isAdminPath(pathname) ? LAST_ADMIN_PATH : LAST_PLAYER_PATH, pathname + search);
	} catch {
		// приватный режим браузера — просто не запоминаем
	}
}

function lastPath(key: string, fallback: string) {
	try {
		return sessionStorage.getItem(key) || fallback;
	} catch {
		return fallback;
	}
}

export function AdminModeSwitch({ compact = false, className }: { compact?: boolean; className?: string }) {
	const { user } = useAuth();
	const { pathname } = useLocation();
	const navigate = useNavigate();

	if (!isStaffRole(user?.role)) return null;

	const adminMode = isAdminPath(pathname);
	const firstAdminPage = adminNavFor(user?.role)[0]?.to ?? "/admin/reports";

	const go = (toAdmin: boolean) => {
		if (toAdmin === adminMode) return;
		navigate(toAdmin ? lastPath(LAST_ADMIN_PATH, firstAdminPage) : lastPath(LAST_PLAYER_PATH, "/requests"));
	};

	const segment = (active: boolean) =>
		cn(
			"relative z-10 flex h-full flex-1 items-center justify-center gap-1.5 rounded-full text-xs font-semibold transition-colors duration-300",
			compact ? "px-2.5" : "px-3.5",
			active ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground",
		);

	return (
		<div
			role="radiogroup"
			aria-label="Режим интерфейса"
			className={cn(
				"relative flex h-10 items-center rounded-full border p-1 transition-colors duration-300",
				adminMode ? "border-primary/40 bg-primary/10" : "border-border bg-secondary/70",
				className,
			)}
		>
			<span
				aria-hidden
				className={cn(
					"absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-gradient-to-r from-amber-400 via-primary to-yellow-300 shadow-[0_6px_20px_-6px_hsl(var(--primary)/0.9)] transition-transform duration-300 ease-[cubic-bezier(.3,1.4,.6,1)]",
					adminMode ? "translate-x-full" : "translate-x-0",
				)}
			/>
			<button
				type="button"
				role="radio"
				aria-checked={!adminMode}
				onClick={() => go(false)}
				className={segment(!adminMode)}
				title="Режим игрока"
			>
				<Gamepad2 className="size-4" />
				{!compact && "Игрок"}
			</button>
			<button
				type="button"
				role="radio"
				aria-checked={adminMode}
				onClick={() => go(true)}
				className={segment(adminMode)}
				title={user?.role === "ADMIN" ? "Панель администратора" : "Панель модератора"}
			>
				<ShieldCheck className="size-4" />
				{!compact && (user?.role === "ADMIN" ? "Админ" : "Модер")}
			</button>
		</div>
	);
}
