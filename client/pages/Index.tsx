import type { ComponentType, CSSProperties, MouseEvent } from "react";
import { Link } from "react-router-dom";
import {
	ArrowRight,
	CalendarClock,
	Check,
	Compass,
	Flag,
	MapPin,
	MessageCircle,
	Plus,
	Search,
	ShieldCheck,
	Sparkles,
	Trophy,
	Users,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Logo } from "@/components/common/Logo";
import { UserAvatar } from "@/components/common/UserAvatar";
import { RankEmblem } from "@/components/common/badges";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { RequestTile, type RequestTileData } from "@/components/request/RequestTile";
import { useAuth, type User } from "@/hooks/useAuth";
import { RANK_ORDER, RANKS } from "@/lib/ranks";
import { sportEmoji } from "@/lib/sports";
import { cn } from "@/lib/utils";

type Icon = ComponentType<{ className?: string }>;

const SPORTS = ["Футбол", "Баскетбол", "Волейбол", "Шахматы", "Большой теннис", "Настольный теннис"];

const STEPS: { icon: Icon; title: string; text: string }[] = [
	{
		icon: Search,
		title: "Найдите игру",
		text: "Фильтры по виду спорта, дате и расстоянию — или создайте свою игру за пару минут.",
	},
	{
		icon: Users,
		title: "Соберитесь вместе",
		text: "Организатор принимает заявки, а участники договариваются в общем чате игры.",
	},
	{
		icon: Trophy,
		title: "Получите очки",
		text: "Организатор вносит результаты раундов, игроки их подтверждают — рейтинг пересчитывается сам.",
	},
];

const FEATURES: { icon: Icon; title: string; text: string }[] = [
	{ icon: MapPin, title: "Игры рядом", text: "Поиск по геолокации и радиусу, место встречи на карте." },
	{ icon: MessageCircle, title: "Чаты", text: "Общий чат каждой игры и личные сообщения игрокам." },
	{ icon: ShieldCheck, title: "Честная игра", text: "Спорные результаты разбирают модераторы, а не алгоритм." },
	{ icon: Flag, title: "Безопасность", text: "Пожаловаться на игрока можно из чата, списка участников или профиля." },
];

const TRUST = ["Отдельный рейтинг в каждом виде спорта", "Результаты подтверждают сами игроки", "Чат для каждой игры"];

// Ближайшая суббота, 19:00 — чтобы пример игры на обложке всегда был в будущем
function nextSaturdayEvening(): string {
	const date = new Date();
	date.setDate(date.getDate() + ((6 - date.getDay() + 7) % 7 || 7));
	date.setHours(19, 0, 0, 0);
	return date.toISOString();
}

const delay = (ms: number): CSSProperties => ({ animationDelay: `${ms}ms` });
const FLOATING = "animate-float rounded-2xl border border-border bg-card shadow-[0_20px_40px_-20px_rgb(0_0_0/0.9)]";

function jumpTo(id: string) {
	return (e: MouseEvent) => {
		e.preventDefault();
		document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
	};
}

export default function Index() {
	const { user } = useAuth();

	return (
		<div className="relative min-h-dvh overflow-x-hidden">
			<div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[900px] bg-grid [mask-image:radial-gradient(ellipse_at_top,black_25%,transparent_70%)]" />
			<div
				aria-hidden
				className="pointer-events-none absolute -top-64 left-1/2 h-[640px] w-[1000px] -translate-x-1/2 rounded-full bg-primary/[0.12] blur-[140px]"
			/>

			<LandingHeader user={user ?? null} />

			<main className="relative">
				<Hero user={user ?? null} />
				<SportsStrip />
				<HowItWorks />
				<Ranks user={user ?? null} />
				<Features />
				<FinalCta user={user ?? null} />
			</main>

			<SiteFooter className="relative mx-auto max-w-6xl px-5 pb-8 sm:px-8" />
		</div>
	);
}

function LandingHeader({ user }: { user: User | null }) {
	const links = [
		{ id: "how", label: "Как это работает" },
		{ id: "ranks", label: "Рейтинг" },
		{ id: "features", label: "Возможности" },
	];
	return (
		<header className="sticky top-0 z-40 border-b border-border/40 bg-background/70 backdrop-blur-xl">
			<div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
				<Logo className="[&>span]:hidden sm:[&>span]:inline" />
				<nav aria-label="Разделы" className="hidden items-center gap-1 md:flex">
					{links.map((link) => (
						<a
							key={link.id}
							href={`#${link.id}`}
							onClick={jumpTo(link.id)}
							className="rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
						>
							{link.label}
						</a>
					))}
				</nav>
				<div className="flex items-center gap-2">
					{user ? (
						<>
							<Button asChild size="sm" className="sm:h-10 sm:px-4 sm:text-sm">
								<Link to="/requests">
									Открыть приложение
									<ArrowRight />
								</Link>
							</Button>
							<Link
								to="/profile"
								aria-label="Мой профиль"
								className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
							>
								<UserAvatar seed={user.id} name={user.nickname} size="sm" />
							</Link>
						</>
					) : (
						<>
							<Button asChild variant="ghost" size="sm" className="sm:h-10 sm:px-4 sm:text-sm">
								<Link to="/login">Войти</Link>
							</Button>
							<Button asChild size="sm" className="sm:h-10 sm:px-4 sm:text-sm">
								<Link to="/register">Регистрация</Link>
							</Button>
						</>
					)}
				</div>
			</div>
		</header>
	);
}

function Hero({ user }: { user: User | null }) {
	return (
		<section className="mx-auto grid max-w-6xl items-center gap-14 px-5 pb-16 pt-14 sm:px-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:pb-24 lg:pt-20">
			<div>
				<span
					className="inline-flex animate-fade-in-up items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary"
					style={delay(0)}
				>
					<Sparkles className="size-3.5" />
					Любительский спорт с рейтингом
				</span>
				<h1
					className="mt-5 animate-fade-in-up font-display text-[40px] font-bold leading-[1.05] tracking-tight sm:text-6xl lg:text-[64px]"
					style={delay(60)}
				>
					Найди игру рядом.
					<br />
					<span className="text-gold-gradient">Поднимись в&nbsp;рейтинге.</span>
				</h1>
				<p className="mt-6 max-w-xl animate-fade-in-up text-lg leading-relaxed text-muted-foreground" style={delay(120)}>
					AthleteLink собирает любительские матчи по футболу, баскетболу, волейболу, шахматам и теннису. Ищите игры по
					времени и расстоянию, общайтесь с командой и зарабатывайте очки за победы.
				</p>
				<div className="mt-8 flex animate-fade-in-up flex-col gap-3 sm:flex-row sm:flex-wrap" style={delay(180)}>
					{user ? (
						<>
							<Button asChild size="xl">
								<Link to="/requests">
									<Compass />
									Найти игру
								</Link>
							</Button>
							<Button asChild size="xl" variant="secondary">
								<Link to="/requests/create">
									<Plus />
									Создать игру
								</Link>
							</Button>
						</>
					) : (
						<>
							<Button asChild size="xl">
								<Link to="/register">
									Начать играть
									<ArrowRight />
								</Link>
							</Button>
							<Button asChild size="xl" variant="secondary">
								<Link to="/login">У меня есть аккаунт</Link>
							</Button>
						</>
					)}
				</div>
				<ul className="mt-8 grid animate-fade-in-up gap-2 text-sm text-muted-foreground sm:grid-cols-1" style={delay(240)}>
					{TRUST.map((item) => (
						<li key={item} className="flex items-center gap-2">
							<Check className="size-4 shrink-0 text-primary" />
							{item}
						</li>
					))}
				</ul>
			</div>

			<HeroShowcase />
		</section>
	);
}

function HeroShowcase() {
	// Иллюстрация на обложке: пример карточки игры, результата раунда, ранга и сообщения в чате
	const sample: RequestTileData = {
		id: "preview",
		title: "Футбол 5×5 в Лужниках",
		sportName: "Футбол",
		maxPlayers: 10,
		currentPlayers: 7,
		eventDate: nextSaturdayEvening(),
		addressText: "Москва, Лужнецкая наб., 24",
		registrationOpen: true,
		status: "PLANNED",
	};
	return (
		<div aria-hidden className="relative mx-auto w-full max-w-[460px] animate-fade-in-up lg:mr-0" style={delay(200)}>
			<div className="absolute -inset-6 rounded-[48px] bg-primary/10 blur-3xl" />
			<div className="relative flex flex-col gap-4">
				<div className="flex justify-end pr-2">
					<div className={cn(FLOATING, "flex items-center gap-3 px-3.5 py-2.5")}>
						<span className="flex size-9 items-center justify-center rounded-xl bg-success/15 text-success">
							<Trophy className="size-4" />
						</span>
						<div>
							<p className="text-xs text-muted-foreground">Раунд 2 · победа</p>
							<p className="font-display text-lg font-bold leading-tight text-success">+24 очка</p>
						</div>
					</div>
				</div>

				<RequestTile request={sample} distance={1200} preview className="rotate-[-1.2deg] bg-card shadow-2xl" />

				<div className="flex items-start gap-3">
					<div className={cn(FLOATING, "w-full p-3.5 sm:w-[58%]")} style={{ animationDelay: "-2.5s" }}>
						<div className="flex items-center gap-3">
							<RankEmblem rank="GOLD" className="size-11" />
							<div className="min-w-0">
								<p className="text-sm font-semibold" style={{ color: RANKS.GOLD.color }}>
									Золото
								</p>
								<p className="truncate text-xs text-muted-foreground">1 240 очков · футбол</p>
							</div>
						</div>
						<Progress value={48} className="mt-3 h-1.5" />
						<p className="mt-1.5 text-[11px] text-muted-foreground">До «Алмаза» — 260 очков</p>
					</div>
					<div className={cn(FLOATING, "mt-6 hidden flex-1 items-start gap-2.5 p-3 sm:flex")} style={{ animationDelay: "-4s" }}>
						<UserAvatar seed="demo-player" name="max_striker" size="sm" />
						<div className="min-w-0">
							<p className="truncate text-xs font-semibold">max_striker</p>
							<p className="text-xs text-muted-foreground">Беру мяч, встречаемся у входа</p>
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}

function SectionHeading({ eyebrow, title, text, className }: { eyebrow: string; title: string; text?: string; className?: string }) {
	return (
		<div className={cn("max-w-3xl", className)}>
			<p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">{eyebrow}</p>
			<h2 className="mt-3 text-balance font-display text-3xl font-bold tracking-tight sm:text-4xl">{title}</h2>
			{text && <p className="mt-4 text-lg text-muted-foreground">{text}</p>}
		</div>
	);
}

function SportsStrip() {
	return (
		<section aria-label="Виды спорта" className="border-y border-border/50 bg-card/40">
			<div className="mx-auto flex max-w-6xl items-center gap-3 overflow-x-auto px-5 py-5 scrollbar-none sm:px-8 lg:justify-center">
				{SPORTS.map((sport) => (
					<span
						key={sport}
						className="inline-flex shrink-0 items-center gap-2 rounded-full border border-border bg-secondary/60 px-4 py-2 text-sm font-medium"
					>
						<span aria-hidden>{sportEmoji(sport)}</span>
						{sport}
					</span>
				))}
			</div>
		</section>
	);
}

function HowItWorks() {
	return (
		<section id="how" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20 sm:px-8 lg:py-28">
			<SectionHeading eyebrow="Как это работает" title="От поиска до рейтинга — три шага" />
			<ol className="mt-12 grid gap-4 md:grid-cols-3">
				{STEPS.map((step, i) => (
					<li key={step.title} className="surface relative overflow-hidden p-6">
						<span aria-hidden className="absolute right-5 top-3 font-display text-7xl font-bold leading-none text-foreground/[0.05]">
							{i + 1}
						</span>
						<span className="flex size-12 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10 text-primary">
							<step.icon className="size-6" />
						</span>
						<h3 className="mt-5 text-lg font-semibold">{step.title}</h3>
						<p className="mt-2 text-muted-foreground">{step.text}</p>
					</li>
				))}
			</ol>
		</section>
	);
}

function Ranks({ user }: { user: User | null }) {
	return (
		<section id="ranks" className="scroll-mt-20 border-y border-border/50 bg-card/30">
			<div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 sm:px-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:py-28">
				<div>
					<SectionHeading
						eyebrow="Рейтинг"
						title="От Бронзы до Мастера"
						text="В каждом виде спорта свой рейтинг. Все начинают с 1000 очков, а дальше всё решают победы, ничьи и поражения."
					/>
					<Button asChild variant="outline" size="lg" className="mt-8">
						<Link to={user ? "/leaderboard" : "/register"}>
							<Trophy />
							{user ? "Открыть таблицу лидеров" : "Занять место в рейтинге"}
						</Link>
					</Button>
				</div>
				<ol className="grid grid-cols-4 gap-x-2 gap-y-5 sm:grid-cols-7 sm:items-end">
					{RANK_ORDER.map((rank, i) => (
						<li key={rank} className="flex flex-col items-center text-center">
							<img
								src={RANKS[rank].emblem}
								alt=""
								loading="lazy"
								draggable={false}
								className="object-contain drop-shadow-[0_10px_20px_rgba(0,0,0,0.5)] transition-transform duration-300 hover:-translate-y-1"
								style={{ width: 48 + i * 6, height: 48 + i * 6 }}
							/>
							<p className="mt-2 whitespace-nowrap text-xs font-semibold" style={{ color: RANKS[rank].color }}>
								{RANKS[rank].label}
							</p>
							<p className="text-[11px] text-muted-foreground">от {RANKS[rank].min.toLocaleString("ru-RU")}</p>
						</li>
					))}
				</ol>
			</div>
		</section>
	);
}

function Features() {
	return (
		<section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20 sm:px-8 lg:py-28">
			<SectionHeading eyebrow="Возможности" title="Всё, чтобы просто выйти и сыграть" />
			<div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
				{FEATURES.map((feature) => (
					<div key={feature.title} className="surface surface-interactive p-6">
						<feature.icon className="size-6 text-primary" />
						<h3 className="mt-4 font-semibold">{feature.title}</h3>
						<p className="mt-1.5 text-sm text-muted-foreground">{feature.text}</p>
					</div>
				))}
			</div>
		</section>
	);
}

function FinalCta({ user }: { user: User | null }) {
	return (
		<section className="mx-auto max-w-6xl px-5 pb-20 sm:px-8">
			<div className="surface gold-glow relative overflow-hidden px-6 py-12 text-center sm:px-12">
				<div aria-hidden className="pointer-events-none absolute inset-0 bg-grid opacity-60" />
				<div aria-hidden className="pointer-events-none absolute -top-24 left-1/2 h-56 w-[520px] -translate-x-1/2 rounded-full bg-primary/20 blur-[90px]" />
				<div className="relative">
					<CalendarClock className="mx-auto size-9 text-primary" />
					<h2 className="mt-4 font-display text-3xl font-bold tracking-tight sm:text-4xl">Готовы к первой игре?</h2>
					<p className="mx-auto mt-3 max-w-lg text-muted-foreground">
						{user
							? "Загляните в ленту — возможно, рядом уже собирают команду."
							: "Регистрация займёт пару минут, а первая игра может случиться уже сегодня."}
					</p>
					<div className="mt-8 flex flex-wrap justify-center gap-3">
						<Button asChild size="lg">
							<Link to={user ? "/requests" : "/register"}>
								{user ? "Найти игру" : "Создать аккаунт"}
								<ArrowRight />
							</Link>
						</Button>
					</div>
				</div>
			</div>
		</section>
	);
}
