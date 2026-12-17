import * as React from "react";

import { cn } from "@/lib/utils";

export const fieldClasses =
	"w-full rounded-xl border border-input bg-background/60 text-[15px] text-foreground placeholder:text-muted-foreground/70 transition-[border-color,box-shadow,background-color] duration-200 hover:border-foreground/25 focus-visible:border-primary/60 focus-visible:bg-background/80 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15 disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-destructive/70 aria-[invalid=true]:focus-visible:ring-destructive/15";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
	({ className, type, ...props }, ref) => (
		<input
			type={type}
			className={cn(fieldClasses, "flex h-11 px-3.5 py-2", className)}
			ref={ref}
			{...props}
		/>
	),
);
Input.displayName = "Input";

export { Input };
