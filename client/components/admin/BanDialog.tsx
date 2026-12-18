import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Ban } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { banUser } from "@/hooks/useAdmin";
import { errorMessage } from "@/lib/errors";
import { cn } from "@/lib/utils";

const DURATIONS = [
	{ id: "1d", label: "1 день", days: 1 },
	{ id: "7d", label: "7 дней", days: 7 },
	{ id: "30d", label: "30 дней", days: 30 },
	{ id: "forever", label: "Навсегда", days: null },
] as const;

interface BanDialogProps {
	user: { id: string; name: string } | null;
	defaultReason?: string;
	onClose: () => void;
	onBanned?: () => void;
}

export function BanDialog({ user, defaultReason = "", onClose, onBanned }: BanDialogProps) {
	const [reason, setReason] = useState(defaultReason);
	const [duration, setDuration] = useState<(typeof DURATIONS)[number]["id"]>("7d");
	const [sending, setSending] = useState(false);

	useEffect(() => {
		if (user) {
			setReason(defaultReason);
			setDuration("7d");
		}
	}, [user, defaultReason]);

	const submit = async () => {
		if (!user || !reason.trim()) return;
		const days = DURATIONS.find((d) => d.id === duration)?.days ?? null;
		setSending(true);
		try {
			await banUser({
				userToBan: user.id,
				reason: reason.trim(),
				expiration: days === null ? null : new Date(Date.now() + days * 86_400_000).toISOString(),
			});
			toast.success(`${user.name} заблокирован${days === null ? " бессрочно" : ` на ${DURATIONS.find((d) => d.id === duration)?.label}`}`);
			onBanned?.();
			onClose();
		} catch (err) {
			toast.error(errorMessage(err, "Не удалось заблокировать", { 409: "Пользователь уже заблокирован", 404: "Пользователь не найден" }));
		} finally {
			setSending(false);
		}
	};

	return (
		<Dialog open={!!user} onOpenChange={(open) => !open && onClose()}>
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle className="flex items-center gap-2">
						<Ban className="size-5 text-destructive" />
						Заблокировать {user?.name}
					</DialogTitle>
					<DialogDescription>
						Пользователь не сможет входить и пользоваться сервисом, пока блокировка действует.
					</DialogDescription>
				</DialogHeader>

				<div className="space-y-5">
					<div className="space-y-2">
						<Label>Срок</Label>
						<div role="radiogroup" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
							{DURATIONS.map((d) => (
								<button
									key={d.id}
									type="button"
									role="radio"
									aria-checked={duration === d.id}
									onClick={() => setDuration(d.id)}
									className={cn(
										"h-10 rounded-xl border text-sm font-medium transition-colors",
										duration === d.id
											? "border-destructive/60 bg-destructive/15 text-foreground"
											: "border-border bg-background/40 text-muted-foreground hover:text-foreground",
									)}
								>
									{d.label}
								</button>
							))}
						</div>
					</div>
					<div className="space-y-2">
						<Label htmlFor="ban-reason">Причина</Label>
						<Textarea
							id="ban-reason"
							value={reason}
							maxLength={255}
							onChange={(e) => setReason(e.target.value)}
							placeholder="Например: оскорбления в чате игры"
						/>
					</div>
				</div>

				<DialogFooter>
					<Button variant="ghost" onClick={onClose} disabled={sending}>
						Отмена
					</Button>
					<Button variant="destructive" onClick={submit} disabled={!reason.trim()} loading={sending}>
						Заблокировать
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
