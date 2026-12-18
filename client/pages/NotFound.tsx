import { Link, useLocation } from "react-router-dom";
import { ArrowLeft, Compass, Home } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Logo } from "@/components/common/Logo";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { useAuth } from "@/hooks/useAuth";

export default function NotFound() {
	const { user } = useAuth();
	const { pathname } = useLocation();

	return (
		<div className="relative flex min-h-dvh flex-col overflow-hidden">
			<div aria-hidden className="pointer-events-none absolute inset-0 bg-grid [mask-image:radial-gradient(ellipse_at_center,black_10%,transparent_65%)]" />
			<header className="relative z-10 mx-auto w-full max-w-6xl px-5 py-5 sm:px-8">
				<Logo />
			</header>

			<main className="relative z-10 flex flex-1 flex-col items-center justify-center px-5 py-12 text-center">
				<p aria-hidden className="text-gold-gradient animate-fade-in-up font-display text-[120px] font-bold leading-none tracking-tighter sm:text-[168px]">
					404
				</p>
				<h1 className="mt-4 animate-fade-in-up font-display text-2xl font-bold sm:text-3xl">Такой страницы нет</h1>
				<p className="mt-3 max-w-md animate-fade-in-up text-muted-foreground">Возможно, ссылка устарела или в адресе опечатка.</p>
				<code className="mt-3 max-w-full animate-fade-in-up truncate rounded-lg border border-border bg-secondary/60 px-2.5 py-1 font-mono text-xs text-foreground/80">
					{pathname}
				</code>
				<div className="mt-8 flex animate-fade-in-up flex-wrap justify-center gap-3">
					{user ? (
						<Button asChild size="lg">
							<Link to="/requests">
								<Compass />
								К поиску игр
							</Link>
						</Button>
					) : (
						<Button asChild size="lg">
							<Link to="/">
								<Home />
								На главную
							</Link>
						</Button>
					)}
					<Button variant="secondary" size="lg" onClick={() => window.history.back()}>
						<ArrowLeft />
						Назад
					</Button>
				</div>
			</main>

			<SiteFooter className="relative z-10 mx-auto w-full max-w-6xl px-5 pb-6 sm:px-8" />
		</div>
	);
}
