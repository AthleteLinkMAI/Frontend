import { Loader2 } from "lucide-react";

import { cn } from "@/lib/utils";

export function Spinner({ className }: { className?: string }) {
	return <Loader2 aria-label="Загрузка" className={cn("size-5 animate-spin text-primary", className)} />;
}

export function PageLoader({ label = "Загружаем…" }: { label?: string }) {
	return (
		<div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-sm text-muted-foreground">
			<Spinner className="size-7" />
			{label}
		</div>
	);
}
