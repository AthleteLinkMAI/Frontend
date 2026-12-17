import type { ReactNode } from "react";
import { CircleAlert } from "lucide-react";

import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

interface FieldProps {
	label: ReactNode;
	htmlFor?: string;
	hint?: ReactNode;
	error?: string | null;
	counter?: { value: number; max: number };
	optional?: boolean;
	className?: string;
	children: ReactNode;
}

export function Field({ label, htmlFor, hint, error, counter, optional, className, children }: FieldProps) {
	return (
		<div className={cn("space-y-2", className)}>
			<div className="flex items-baseline justify-between gap-3">
				<Label htmlFor={htmlFor}>
					{label}
					{optional && <span className="ml-1.5 font-normal text-muted-foreground">· необязательно</span>}
				</Label>
				{counter && (
					<span
						className={cn(
							"text-xs tabular-nums text-muted-foreground",
							counter.value > counter.max && "font-semibold text-destructive",
						)}
					>
						{counter.value}/{counter.max}
					</span>
				)}
			</div>
			{children}
			{error ? (
				<p role="alert" className="flex items-start gap-1.5 text-xs font-medium text-destructive">
					<CircleAlert className="mt-px size-3.5 shrink-0" />
					{error}
				</p>
			) : hint ? (
				<p className="text-xs text-muted-foreground">{hint}</p>
			) : null}
		</div>
	);
}
