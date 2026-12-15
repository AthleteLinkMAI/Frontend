import {
	CalendarDays,
	Compass,
	Flag,
	Scale,
	Settings,
	Trophy,
	UserRound,
	UsersRound,
	type LucideIcon,
} from "lucide-react";

import type { UserRole } from "@/hooks/useAuth";

export interface NavItem {
	to: string;
	label: string;
	short?: string;
	icon: LucideIcon;
	match: (pathname: string) => boolean;
	roles?: UserRole[];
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

// Споры по результатам разбирает только администратор (game-service), жалобы и баны — и модератор
export const ADMIN_NAV: NavItem[] = [
	{
		to: "/admin/disputes",
		label: "Споры",
		icon: Scale,
		match: (p) => p.startsWith("/admin/disputes"),
		roles: ["ADMIN"],
	},
	{
		to: "/admin/reports",
		label: "Жалобы",
		icon: Flag,
		match: (p) => p.startsWith("/admin/reports"),
		roles: ["ADMIN", "MODERATOR"],
	},
	{
		to: "/admin/users",
		label: "Пользователи",
		icon: UsersRound,
		match: (p) => p.startsWith("/admin/users"),
		roles: ["ADMIN", "MODERATOR"],
	},
];

export const isStaffRole = (role?: UserRole | null) => role === "ADMIN" || role === "MODERATOR";

export const adminNavFor = (role?: UserRole | null) => ADMIN_NAV.filter((item) => !item.roles || item.roles.includes(role!));
