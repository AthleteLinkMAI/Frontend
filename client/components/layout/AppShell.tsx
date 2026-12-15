import { useEffect, type ReactNode } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { Plus, Scale } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Logo } from "@/components/common/Logo";
import { useAuth } from "@/hooks/useAuth";
import { greeting, todayLabel } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PLAYER_NAV, type NavItem } from "./nav";
import { SiteFooter } from "./SiteFooter";
import { UpcomingGames } from "./UpcomingGames";
import { UserMenu } from "./UserMenu";

function SidebarLink({ item, active }: { item: NavItem; active: boolean }) {
	const Icon = item.icon;
	return (
		<Link
			to={item.to}
			aria-current={active ? "page" : undefined}
			className={cn(
				"group relative flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors",
				active
					? "bg-primary/10 text-primary"
					: "text-muted-foreground hover:bg-secondary hover:text-foreground",
			)}
		>
			{active && <span className="absolute -left-3 top-2 h-7 w-1 rounded-r-full bg-primary" />}
			<Icon className="size-[18px] shrink-0" />
			{item.label}
		</Link>
	);
}

function Sidebar({ pathname }: { pathname: string }) {
	const { user } = useAuth();
	const isAdmin = user?.role === "ADMIN";

	return (
		<aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-border/70 bg-background/85 px-4 pb-4 pt-5 lg:flex">
			<Logo to="/requests" className="px-2" />

			<Button asChild size="lg" className="mt-7 w-full">
				<Link to="/requests/create">
					<Plus className="!size-5" />
					Создать игру
				</Link>
			</Button>

			<nav className="mt-6 flex flex-col gap-1" aria-label="Основная навигация">
				{PLAYER_NAV.map((item) => (
					<SidebarLink key={item.to} item={item} active={item.match(pathname)} />
				))}
			</nav>

			{isAdmin && (
				<div className="mt-6">
					<p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground/70">
						Администрирование
					</p>
					<SidebarLink
						item={{ to: "/admin/disputes", label: "Споры", icon: Scale, match: () => false }}
						active={pathname.startsWith("/admin")}
					/>
				</div>
			)}

			<div className="mt-auto">
				<UserMenu variant="card" />
			</div>
		</aside>
	);
}

function TopBar() {
	const { user } = useAuth();
	const name = user?.name || user?.nickname;
	return (
		<header className="sticky top-0 z-30 border-b border-border/60 bg-background/80 backdrop-blur-md">
			<div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
				<Logo to="/requests" className="lg:hidden" />
				<div className="hidden min-w-0 lg:block">
					<p className="truncate text-sm font-semibold">
						{greeting()}
						{name ? `, ${name}` : ""}
					</p>
					<p className="text-xs text-muted-foreground">{todayLabel()}</p>
				</div>
				<div className="flex items-center gap-2">
					<UpcomingGames />
					<UserMenu className="lg:hidden" />
				</div>
			</div>
		</header>
	);
}

function MobileTab({ item, active }: { item: NavItem; active: boolean }) {
	const Icon = item.icon;
	return (
		<Link
			to={item.to}
			aria-current={active ? "page" : undefined}
			className={cn(
				"flex flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors",
				active ? "text-primary" : "text-muted-foreground hover:text-foreground",
			)}
		>
			<Icon className={cn("size-[22px] transition-transform", active && "scale-110")} />
			{item.short ?? item.label}
		</Link>
	);
}

function MobileNav({ pathname }: { pathname: string }) {
	const [find, mine, rating, profile] = PLAYER_NAV;
	return (
		<nav
			aria-label="Навигация"
			className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-border/70 bg-background/90 backdrop-blur-md lg:hidden"
		>
			<div className="mx-auto flex h-16 max-w-md items-stretch px-2">
				<MobileTab item={find} active={find.match(pathname)} />
				<MobileTab item={mine} active={mine.match(pathname)} />
				<div className="flex flex-1 items-center justify-center">
					<Link
						to="/requests/create"
						aria-label="Создать игру"
						className="-mt-7 flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-[0_12px_30px_-10px_hsl(var(--primary)/0.9)] ring-4 ring-background transition-transform active:scale-95"
					>
						<Plus className="size-7" />
					</Link>
				</div>
				<MobileTab item={rating} active={rating.match(pathname)} />
				<MobileTab item={profile} active={profile.match(pathname)} />
			</div>
		</nav>
	);
}

export function AppShell({ children }: { children?: ReactNode }) {
	const { pathname } = useLocation();

	useEffect(() => {
		window.scrollTo({ top: 0 });
	}, [pathname]);

	return (
		<div className="min-h-dvh">
			<Sidebar pathname={pathname} />
			<div className="flex min-h-dvh flex-col lg:pl-64">
				<TopBar />
				<main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-10 pt-6 sm:px-6 sm:pt-8 lg:px-8">
					{children ?? <Outlet />}
				</main>
				<div className="mx-auto w-full max-w-6xl px-4 pb-28 sm:px-6 lg:px-8 lg:pb-8">
					<SiteFooter />
				</div>
			</div>
			<MobileNav pathname={pathname} />
		</div>
	);
}
