import type { ReactNode } from "react";
import { MapPin, MessageCircle, Trophy } from "lucide-react";

import { Logo } from "@/components/common/Logo";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { RANK_ORDER, RANKS } from "@/lib/ranks";
import { cn } from "@/lib/utils";

const PERKS = [
	{ icon: MapPin, title: "Игры рядом", text: "Футбол, баскетбол, волейбол, шахматы и теннис — по времени и расстоянию." },
	{ icon: MessageCircle, title: "Всё в одном месте", text: "Заявки, список участников и чат игры." },
	{ icon: Trophy, title: "Честный рейтинг", text: "Результаты подтверждают сами игроки, споры решают модераторы." },
];

interface AuthLayoutProps {
	title: string;
	description?: ReactNode;
	children: ReactNode;
	footer?: ReactNode;
	className?: string;
}

export function AuthLayout({ title, description, children, footer, className }: AuthLayoutProps) {
	return (
		<div className="relative flex min-h-dvh flex-col overflow-hidden">
			<div aria-hidden className="pointer-events-none absolute inset-0 bg-grid [mask-image:radial-gradient(ellipse_at_top,black_20%,transparent_70%)]" />
			<div
				aria-hidden
				className="pointer-events-none absolute -top-48 left-1/2 h-[520px] w-[820px] -translate-x-1/2 rounded-full bg-primary/[0.13] blur-[120px]"
			/>

			<header className="relative z-10 mx-auto flex w-full max-w-6xl items-center px-5 py-5 sm:px-8">
				<Logo />
			</header>

			<main className="relative z-10 mx-auto grid w-full max-w-6xl flex-1 items-center gap-12 px-4 pb-10 pt-2 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,460px)]">
				<aside className="hidden animate-fade-in-up lg:block">
					<p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">Спортивная соцсеть</p>
					<h2 className="mt-4 font-display text-4xl font-bold leading-[1.1] tracking-tight xl:text-5xl">
						Играй чаще.
						<br />
						<span className="text-gold-gradient">Расти в рейтинге.</span>
					</h2>
					<ul className="mt-8 max-w-md space-y-5">
						{PERKS.map((perk) => (
							<li key={perk.title} className="flex gap-3.5">
								<span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
									<perk.icon className="size-5" />
								</span>
								<div>
									<p className="font-semibold">{perk.title}</p>
									<p className="text-sm text-muted-foreground">{perk.text}</p>
								</div>
							</li>
						))}
					</ul>
					<div className="mt-10 flex items-end gap-1.5" aria-hidden>
						{RANK_ORDER.map((rank, i) => (
							<img
								key={rank}
								src={RANKS[rank].emblem}
								alt=""
								draggable={false}
								className="object-contain drop-shadow-[0_8px_16px_rgba(0,0,0,0.5)]"
								style={{ width: 34 + i * 4, height: 34 + i * 4 }}
							/>
						))}
					</div>
				</aside>

				<section className={cn("surface w-full animate-fade-in-up p-6 sm:p-8", className)}>
					<h1 className="font-display text-2xl font-bold tracking-tight sm:text-[26px]">{title}</h1>
					{description && <p className="mt-2 text-sm text-muted-foreground">{description}</p>}
					<div className="mt-6">{children}</div>
					{footer && <div className="mt-6 border-t border-border pt-5 text-center text-sm text-muted-foreground">{footer}</div>}
				</section>
			</main>

			<SiteFooter className="relative z-10 mx-auto w-full max-w-6xl px-5 pb-6 sm:px-8" />
		</div>
	);
}
