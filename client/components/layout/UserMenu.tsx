import { Link } from "react-router-dom";
import { ChevronsUpDown, LogOut, Settings, UserRound } from "lucide-react";

import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { UserAvatar } from "@/components/common/UserAvatar";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";

export const ROLE_LABEL = { ADMIN: "Администратор", MODERATOR: "Модератор", USER: "Игрок" } as const;

export function displayName(user?: { name?: string | null; surname?: string | null; nickname?: string } | null) {
	if (!user) return "";
	const full = [user.name, user.surname].filter(Boolean).join(" ");
	return full || user.nickname || "";
}

interface UserMenuProps {
	variant?: "avatar" | "card";
	className?: string;
}

export function UserMenu({ variant = "avatar", className }: UserMenuProps) {
	const { user, logoutUser } = useAuth();
	if (!user) return null;

	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				{variant === "card" ? (
					<button
						className={cn(
							"flex w-full items-center gap-3 rounded-2xl border border-border/70 bg-secondary/40 p-2.5 text-left transition-colors hover:border-primary/30 hover:bg-secondary",
							className,
						)}
					>
						<UserAvatar seed={user.id} name={user.nickname} size="md" />
						<div className="min-w-0 flex-1">
							<p className="truncate text-sm font-semibold">{displayName(user)}</p>
							<p className="truncate text-xs text-muted-foreground">@{user.nickname}</p>
						</div>
						<ChevronsUpDown className="size-4 text-muted-foreground" />
					</button>
				) : (
					<button
						aria-label="Меню профиля"
						className={cn("rounded-full transition-transform active:scale-95", className)}
					>
						<UserAvatar seed={user.id} name={user.nickname} size="md" />
					</button>
				)}
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" side={variant === "card" ? "top" : "bottom"} className="w-60">
				<DropdownMenuLabel className="font-normal">
					<p className="truncate text-sm font-semibold">{displayName(user)}</p>
					<p className="truncate text-xs text-muted-foreground">{user.email}</p>
					<p className="mt-1 text-xs text-primary">{ROLE_LABEL[user.role] ?? user.role}</p>
				</DropdownMenuLabel>
				<DropdownMenuSeparator />
				<DropdownMenuItem asChild>
					<Link to="/profile">
						<UserRound />
						Профиль
					</Link>
				</DropdownMenuItem>
				<DropdownMenuItem asChild>
					<Link to="/settings">
						<Settings />
						Настройки
					</Link>
				</DropdownMenuItem>
				<DropdownMenuSeparator />
				<DropdownMenuItem onSelect={() => logoutUser()} className="text-destructive focus:text-destructive">
					<LogOut />
					Выйти
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
