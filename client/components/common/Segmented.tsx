import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export interface SegmentedOption<T extends string> {
	value: T;
	label: ReactNode;
	icon?: ReactNode;
	count?: number;
}

interface SegmentedProps<T extends string> {
	value: T;
	options: SegmentedOption<T>[];
	onChange: (value: T) => void;
	label: string;
	size?: "sm" | "md";
	stretch?: boolean;
	className?: string;
}

export function Segmented<T extends string>({
	value,
	options,
	onChange,
	label,
	size = "md",
	stretch,
	className,
}: SegmentedProps<T>) {
	return (
		<div
			role="radiogroup"
			aria-label={label}
			className={cn(
				"inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-xl border border-border bg-secondary/60 p-1 scrollbar-none",
				stretch && "flex w-full sm:inline-flex sm:w-auto",
				className,
			)}
		>
			{options.map((option) => {
				const active = option.value === value;
				return (
					<button
						key={option.value}
						type="button"
						role="radio"
						aria-checked={active}
						onClick={() => onChange(option.value)}
						className={cn(
							"inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-4",
							size === "sm" ? "h-8 px-2.5 text-[13px]" : "h-8 px-2.5 text-[13px] sm:h-9 sm:px-3.5 sm:text-sm",
							stretch && "flex-1 sm:flex-none",
							active
								? "bg-primary text-primary-foreground shadow-[0_8px_20px_-12px_hsl(var(--primary))]"
								: "text-muted-foreground hover:bg-background/60 hover:text-foreground",
						)}
					>
						{option.icon}
						{option.label}
						{option.count != null && (
							<span
								className={cn(
									"rounded-full px-1.5 text-[11px] font-semibold leading-5",
									active ? "bg-primary-foreground/15" : "bg-background/70 text-foreground/70",
								)}
							>
								{option.count}
							</span>
						)}
					</button>
				);
			})}
		</div>
	);
}

interface ChipProps {
	active: boolean;
	onClick: () => void;
	children: ReactNode;
	className?: string;
}

export function Chip({ active, onClick, children, className }: ChipProps) {
	return (
		<button
			type="button"
			aria-pressed={active}
			onClick={onClick}
			className={cn(
				"inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-all duration-200 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
				active
					? "border-primary/70 bg-primary text-primary-foreground shadow-[0_8px_20px_-12px_hsl(var(--primary))]"
					: "border-border bg-secondary/50 text-foreground/80 hover:border-foreground/25 hover:bg-secondary hover:text-foreground",
				className,
			)}
		>
			{children}
		</button>
	);
}
