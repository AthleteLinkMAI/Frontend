import * as React from "react";
import * as ProgressPrimitive from "@radix-ui/react-progress";

import { cn } from "@/lib/utils";

interface ProgressProps extends React.ComponentPropsWithoutRef<typeof ProgressPrimitive.Root> {
	indicatorClassName?: string;
	indicatorStyle?: React.CSSProperties;
}

const Progress = React.forwardRef<React.ElementRef<typeof ProgressPrimitive.Root>, ProgressProps>(
	({ className, value, indicatorClassName, indicatorStyle, ...props }, ref) => (
		<ProgressPrimitive.Root
			ref={ref}
			className={cn("relative h-2 w-full overflow-hidden rounded-full bg-secondary", className)}
			{...props}
		>
			<ProgressPrimitive.Indicator
				className={cn(
					"h-full w-full flex-1 rounded-full bg-gradient-to-r from-amber-500 via-primary to-yellow-200 transition-transform duration-700 ease-out",
					indicatorClassName,
				)}
				style={{ transform: `translateX(-${100 - (value || 0)}%)`, ...indicatorStyle }}
			/>
		</ProgressPrimitive.Root>
	),
);
Progress.displayName = ProgressPrimitive.Root.displayName;

export { Progress };
