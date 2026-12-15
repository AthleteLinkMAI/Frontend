import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

import { cn } from "@/lib/utils";

interface PageHeaderProps {
	title: ReactNode;
	description?: ReactNode;
	eyebrow?: ReactNode;
	actions?: ReactNode;
	back?: { to: string; label: string };
	// Действия дублируются нижней панелью на телефоне
	hideActionsOnMobile?: boolean;
	className?: string;
}

export function PageHeader({ title, description, eyebrow, actions, back, hideActionsOnMobile, className }: PageHeaderProps) {
	return (
		<header className={cn("mb-6 flex flex-col gap-4 sm:mb-8", className)}>
			{back && (
				<Link
					to={back.to}
					className="inline-flex w-fit items-center gap-1.5 rounded-lg text-sm text-muted-foreground transition-colors hover:text-foreground"
				>
					<ArrowLeft className="size-4" />
					{back.label}
				</Link>
			)}
			<div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
				<div className="min-w-0">
					{eyebrow && (
						<div className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-primary">{eyebrow}</div>
					)}
					<h1 className="font-display text-2xl font-semibold leading-tight tracking-tight text-foreground sm:text-3xl">
						{title}
					</h1>
					{description && <p className="mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">{description}</p>}
				</div>
				{actions && (
					<div className={cn("flex shrink-0 flex-wrap items-center gap-2", hideActionsOnMobile && "hidden sm:flex")}>
						{actions}
					</div>
				)}
			</div>
		</header>
	);
}
