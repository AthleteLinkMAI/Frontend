import type { ReactNode } from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const calloutVariants = cva("flex items-start gap-3 rounded-xl border p-3.5 text-sm [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:shrink-0", {
	variants: {
		variant: {
			info: "border-info/25 bg-info/10 text-foreground [&>svg]:text-info",
			warning: "border-warning/25 bg-warning/10 text-foreground [&>svg]:text-warning",
			success: "border-success/25 bg-success/10 text-foreground [&>svg]:text-success",
			destructive: "border-destructive/25 bg-destructive/10 text-foreground [&>svg]:text-destructive",
			gold: "border-primary/25 bg-primary/10 text-foreground [&>svg]:text-primary",
			muted: "border-border bg-secondary/50 text-muted-foreground [&>svg]:text-muted-foreground",
		},
	},
	defaultVariants: { variant: "info" },
});

interface CalloutProps extends VariantProps<typeof calloutVariants> {
	icon?: ReactNode;
	title?: ReactNode;
	children?: ReactNode;
	className?: string;
}

export function Callout({ icon, title, children, variant, className }: CalloutProps) {
	return (
		<div role="status" className={cn(calloutVariants({ variant }), className)}>
			{icon}
			<div className="min-w-0 space-y-0.5">
				{title && <p className="font-semibold text-foreground">{title}</p>}
				{children && <div className={title ? "text-muted-foreground" : undefined}>{children}</div>}
			</div>
		</div>
	);
}
