import { useId } from "react";
import { Link } from "react-router-dom";

import { cn } from "@/lib/utils";
import { SITE } from "@/config/site";

export function LogoMark({ className }: { className?: string }) {
	const id = useId();
	return (
		<svg viewBox="0 0 64 64" aria-hidden className={cn("size-9 shrink-0", className)}>
			<defs>
				<linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
					<stop offset="0" stopColor="#FFE48A" />
					<stop offset="0.5" stopColor="#FAC523" />
					<stop offset="1" stopColor="#D99206" />
				</linearGradient>
			</defs>
			<rect width="64" height="64" rx="16" fill="#16130f" stroke="#2c271f" strokeWidth="2" />
			<path d="M32 9 52 54H42.5L38.6 44.6H25.4L21.5 54H12L32 9Zm0 19.2-3.9 9.4h7.8L32 28.2Z" fill={`url(#${id})`} />
		</svg>
	);
}

interface LogoProps {
	to?: string;
	className?: string;
	markClassName?: string;
	showText?: boolean;
}

export function Logo({ to = "/", className, markClassName, showText = true }: LogoProps) {
	return (
		<Link
			to={to}
			aria-label={SITE.name}
			className={cn(
				"group inline-flex items-center gap-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
				className,
			)}
		>
			<LogoMark className={cn("transition-transform duration-300 group-hover:-rotate-6", markClassName)} />
			{showText && (
				<span className="whitespace-nowrap font-display text-[17px] font-semibold tracking-tight text-foreground">
					Athlete<span className="text-primary">Link</span>
				</span>
			)}
		</Link>
	);
}
