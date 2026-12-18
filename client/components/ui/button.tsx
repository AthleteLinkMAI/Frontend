import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
	"relative inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold select-none transition-all duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-45 active:scale-[0.97] [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
	{
		variants: {
			variant: {
				default:
					"bg-primary text-primary-foreground shadow-[0_10px_28px_-14px_hsl(var(--primary)/0.9)] hover:brightness-110 hover:shadow-[0_14px_34px_-12px_hsl(var(--primary)/0.85)]",
				secondary:
					"border border-border bg-secondary text-secondary-foreground hover:border-foreground/20 hover:bg-secondary/70",
				outline:
					"border border-border bg-transparent text-foreground hover:border-primary/40 hover:bg-primary/5 hover:text-foreground",
				ghost: "text-foreground/80 hover:bg-secondary hover:text-foreground",
				destructive:
					"bg-destructive text-destructive-foreground shadow-[0_10px_28px_-16px_hsl(var(--destructive)/0.9)] hover:brightness-110",
				"destructive-outline":
					"border border-destructive/40 text-destructive hover:border-destructive/70 hover:bg-destructive/10",
				success:
					"bg-success text-success-foreground shadow-[0_10px_28px_-16px_hsl(var(--success)/0.9)] hover:brightness-110",
				link: "h-auto px-0 text-primary underline-offset-4 hover:underline active:scale-100",
			},
			size: {
				default: "h-10 px-4",
				sm: "h-9 rounded-lg px-3 text-[13px]",
				lg: "h-12 rounded-2xl px-6 text-[15px]",
				xl: "h-14 rounded-2xl px-8 text-base",
				icon: "h-10 w-10",
				"icon-sm": "h-8 w-8 rounded-lg",
			},
		},
		defaultVariants: {
			variant: "default",
			size: "default",
		},
	},
);

export interface ButtonProps
	extends React.ButtonHTMLAttributes<HTMLButtonElement>,
		VariantProps<typeof buttonVariants> {
	asChild?: boolean;
	loading?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
	({ className, variant, size, asChild = false, loading = false, disabled, children, ...props }, ref) => {
		if (asChild) {
			return (
				<Slot className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props}>
					{children}
				</Slot>
			);
		}
		return (
			<button
				className={cn(buttonVariants({ variant, size, className }))}
				ref={ref}
				disabled={disabled || loading}
				aria-busy={loading || undefined}
				{...props}
			>
				{loading && <Loader2 className="animate-spin" />}
				{children}
			</button>
		);
	},
);
Button.displayName = "Button";

export { Button, buttonVariants };
