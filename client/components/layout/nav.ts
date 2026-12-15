import { CalendarDays, Compass, Settings, Trophy, UserRound, type LucideIcon } from "lucide-react";

export interface NavItem {
	to: string;
	label: string;
	short?: string;
	icon: LucideIcon;
	match: (pathname: string) => boolean;
}

export const PLAYER_NAV: NavItem[] = [
	{
		to: "/requests",
		label: "Найти игру",
		short: "Игры",
		icon: Compass,
		match: (p) => p === "/requests" || (p.startsWith("/requests/") && p !== "/requests/create"),
	},
	{
		to: "/my-requests",
		label: "Мои игры",
		short: "Мои",
		icon: CalendarDays,
		match: (p) => p.startsWith("/my-requests"),
	},
	{
		to: "/leaderboard",
		label: "Рейтинг",
		icon: Trophy,
		match: (p) => p.startsWith("/leaderboard"),
	},
	{
		to: "/profile",
		label: "Профиль",
		icon: UserRound,
		match: (p) => p.startsWith("/profile") || p.startsWith("/user/"),
	},
	{
		to: "/settings",
		label: "Настройки",
		icon: Settings,
		match: (p) => p.startsWith("/settings"),
	},
];
