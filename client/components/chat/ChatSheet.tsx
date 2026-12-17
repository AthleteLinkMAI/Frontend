import type { ComponentProps } from "react";
import { X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { ChatPanel } from "./ChatPanel";

type ChatSheetProps = Omit<ComponentProps<typeof ChatPanel>, "className" | "headerAction"> & {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	side?: "bottom" | "right";
};

// Чат во всплывающей панели: снизу на телефоне, справа на компьютере
export function ChatSheet({ open, onOpenChange, side = "bottom", ...panel }: ChatSheetProps) {
	return (
		<Sheet open={open} onOpenChange={onOpenChange}>
			<SheetContent
				side={side}
				hideClose
				aria-describedby={undefined}
				className={cn("gap-0 overflow-hidden p-0", side === "bottom" ? "h-[88dvh]" : "w-full sm:max-w-md")}
			>
				<SheetTitle className="sr-only">{panel.title}</SheetTitle>
				<ChatPanel
					{...panel}
					className="h-full rounded-none border-0 bg-transparent shadow-none"
					headerAction={
						<SheetClose asChild>
							<Button variant="ghost" size="icon-sm" aria-label="Закрыть чат">
								<X />
							</Button>
						</SheetClose>
					}
				/>
			</SheetContent>
		</Sheet>
	);
}
