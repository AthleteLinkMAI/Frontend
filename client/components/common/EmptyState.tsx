import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

interface EmptyStateProps {
	icon?: ReactNode;
	title: string;
	description?: ReactNode;
	action?: ReactNode;
	className?: string;
	compact?: boolean;
}

export function EmptyState({ icon, title, description, action, className, compact }: EmptyStateProps) {
	return (
		<div
			className={cn(
				"flex flex-col items-center justify-center text-center",
				compact ? "gap-2 px-4 py-8" : "gap-3 px-6 py-14",
				className,
			)}
		>
			{icon && (
				<div
					className={cn(
						"mb-1 flex items-center justify-center rounded-2xl border border-primary/20 bg-primary/10 text-primary [&_svg]:size-6",
						compact ? "size-11 text-xl" : "size-14 text-2xl",
					)}
				>
					{icon}
				</div>
			)}
			<p className={cn("font-semibold text-foreground", compact ? "text-sm" : "text-base")}>{title}</p>
			{description && <div className="max-w-sm text-sm text-muted-foreground">{description}</div>}
			{action && <div className="mt-2 flex flex-wrap justify-center gap-2">{action}</div>}
		</div>
	);
}
