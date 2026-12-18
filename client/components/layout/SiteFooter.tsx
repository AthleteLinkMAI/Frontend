import { Code2 } from "lucide-react";

import { SITE } from "@/config/site";
import { cn } from "@/lib/utils";

export function SiteFooter({ className }: { className?: string }) {
	const year = new Date().getFullYear();
	return (
		<footer
			className={cn(
				"flex flex-col items-center justify-between gap-3 border-t border-border/60 pt-6 text-xs text-muted-foreground sm:flex-row",
				className,
			)}
		>
			<p>
				© {year} {SITE.team} · {SITE.name}
			</p>
			{SITE.sourceCodeUrl ? (
				<a
					href={SITE.sourceCodeUrl}
					target="_blank"
					rel="noreferrer"
					className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 transition-colors hover:bg-secondary hover:text-foreground"
				>
					<Code2 className="size-3.5" />
					Исходный код
				</a>
			) : (
				<span className="inline-flex items-center gap-1.5 px-2 py-1" title="Ссылка появится позже">
					<Code2 className="size-3.5" />
					Исходный код — скоро
				</span>
			)}
		</footer>
	);
}
