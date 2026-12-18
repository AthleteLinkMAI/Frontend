import { cn } from "@/lib/utils";

// Фото профиля бэкенд не хранит — рисуем инициалы на градиенте, стабильном для пользователя
const GRADIENTS = [
	"from-amber-300 to-orange-500",
	"from-yellow-300 to-amber-600",
	"from-orange-300 to-rose-500",
	"from-lime-300 to-emerald-600",
	"from-sky-300 to-indigo-500",
	"from-fuchsia-300 to-purple-600",
	"from-teal-300 to-cyan-600",
	"from-rose-300 to-red-600",
];

function hash(value: string): number {
	let h = 0;
	for (let i = 0; i < value.length; i++) h = (h * 31 + value.charCodeAt(i)) | 0;
	return Math.abs(h);
}

export function initials(name?: string | null): string {
	const clean = (name ?? "").replace(/[^\p{L}\p{N}\s_-]/gu, " ").trim();
	if (!clean) return "?";
	const parts = clean.split(/[\s_-]+/).filter(Boolean);
	const letters = parts.length > 1 ? parts[0][0] + parts[1][0] : clean.slice(0, 2);
	return letters.toUpperCase();
}

const SIZES = {
	xs: "size-6 text-[10px]",
	sm: "size-8 text-xs",
	md: "size-10 text-sm",
	lg: "size-14 text-lg",
	xl: "size-24 text-3xl",
} as const;

interface UserAvatarProps {
	seed?: string | null;
	name?: string | null;
	size?: keyof typeof SIZES;
	className?: string;
}

export function UserAvatar({ seed, name, size = "md", className }: UserAvatarProps) {
	const gradient = GRADIENTS[hash(seed || name || "?") % GRADIENTS.length];
	return (
		<span
			aria-hidden
			className={cn(
				"inline-flex shrink-0 select-none items-center justify-center rounded-full bg-gradient-to-br font-display font-semibold text-black/80 ring-2 ring-background",
				gradient,
				SIZES[size],
				className,
			)}
		>
			{initials(name)}
		</span>
	);
}
