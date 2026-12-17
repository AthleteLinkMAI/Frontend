import { useEffect, useState } from "react";
import { Minus, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface StepperProps {
	value: number;
	min: number;
	max: number;
	onChange: (value: number) => void;
	label: string;
	id?: string;
	disabled?: boolean;
	invalid?: boolean;
	className?: string;
}

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

export function Stepper({ value, min, max, onChange, label, id, disabled, invalid, className }: StepperProps) {
	const [draft, setDraft] = useState(String(value));

	useEffect(() => setDraft(String(value)), [value]);

	const commit = () => {
		const parsed = Number.parseInt(draft, 10);
		const next = Number.isNaN(parsed) ? value : clamp(parsed, min, max);
		setDraft(String(next));
		if (next !== value) onChange(next);
	};

	return (
		<div
			aria-invalid={invalid || undefined}
			className={cn(
				"inline-flex items-center gap-1 rounded-xl border border-input bg-background/60 p-1 transition-colors aria-[invalid=true]:border-destructive/70",
				disabled && "opacity-50",
				className,
			)}
		>
			<Button
				type="button"
				variant="ghost"
				size="icon-sm"
				onClick={() => onChange(clamp(value - 1, min, max))}
				disabled={disabled || value <= min}
				aria-label={`Уменьшить: ${label}`}
			>
				<Minus />
			</Button>
			<input
				id={id}
				inputMode="numeric"
				aria-label={label}
				value={draft}
				disabled={disabled}
				onChange={(e) => setDraft(e.target.value.replace(/\D/g, "").slice(0, 3))}
				onBlur={commit}
				onKeyDown={(e) => {
					if (e.key === "Enter") {
						e.preventDefault();
						commit();
					}
					if (e.key === "ArrowUp") onChange(clamp(value + 1, min, max));
					if (e.key === "ArrowDown") onChange(clamp(value - 1, min, max));
				}}
				className="w-12 bg-transparent text-center text-base font-semibold tabular-nums text-foreground outline-none disabled:cursor-not-allowed"
			/>
			<Button
				type="button"
				variant="ghost"
				size="icon-sm"
				onClick={() => onChange(clamp(value + 1, min, max))}
				disabled={disabled || value >= max}
				aria-label={`Увеличить: ${label}`}
			>
				<Plus />
			</Button>
		</div>
	);
}
