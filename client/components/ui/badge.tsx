import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
	"inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium leading-5 [&_svg]:size-3.5 [&_svg]:shrink-0",
	{
		variants: {
			variant: {
				default: "border-primary/30 bg-primary/15 text-primary",
				solid: "border-transparent bg-primary text-primary-foreground",
				secondary: "border-border bg-secondary text-foreground/85",
				outline: "border-border text-foreground/80",
				success: "border-success/30 bg-success/15 text-success",
				warning: "border-warning/30 bg-warning/15 text-warning",
				destructive: "border-destructive/30 bg-destructive/15 text-destructive",
				info: "border-info/30 bg-info/15 text-info",
			},
		},
		defaultVariants: {
			variant: "default",
		},
	},
);

export interface BadgeProps
	extends React.HTMLAttributes<HTMLSpanElement>,
		VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
	return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
