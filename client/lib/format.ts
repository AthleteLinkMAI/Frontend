const toDate = (value: string | number | Date) => (value instanceof Date ? value : new Date(value));

const isValid = (d: Date) => !Number.isNaN(d.getTime());

const dateTimeFmt = new Intl.DateTimeFormat("ru-RU", {
	weekday: "short",
	day: "numeric",
	month: "short",
	hour: "2-digit",
	minute: "2-digit",
});

const fullDateFmt = new Intl.DateTimeFormat("ru-RU", {
	day: "numeric",
	month: "long",
	year: "numeric",
});

const dayMonthFmt = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long" });

const timeFmt = new Intl.DateTimeFormat("ru-RU", { hour: "2-digit", minute: "2-digit" });

const weekdayFmt = new Intl.DateTimeFormat("ru-RU", { weekday: "long" });

// «пт, 19 дек., 18:30»
export function formatDateTime(value: string | number | Date): string {
	const d = toDate(value);
	return isValid(d) ? dateTimeFmt.format(d) : "—";
}

// «19 декабря 2026 г.»
export function formatDate(value: string | number | Date | null | undefined): string {
	if (value == null) return "—";
	const d = toDate(value);
	return isValid(d) ? fullDateFmt.format(d).replace(" г.", "") : "—";
}

export function formatTime(value: string | number | Date): string {
	const d = toDate(value);
	return isValid(d) ? timeFmt.format(d) : "";
}

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

// «Сегодня», «Завтра», «Вчера» или «19 декабря»
export function formatDay(value: string | number | Date): string {
	const d = toDate(value);
	if (!isValid(d)) return "—";
	const diff = Math.round((startOfDay(d).getTime() - startOfDay(new Date()).getTime()) / 86_400_000);
	if (diff === 0) return "Сегодня";
	if (diff === 1) return "Завтра";
	if (diff === -1) return "Вчера";
	const sameYear = d.getFullYear() === new Date().getFullYear();
	return sameYear ? dayMonthFmt.format(d) : formatDate(d);
}

// «Сегодня, 18:30» / «Завтра, 09:00» / «19 декабря, 18:30»
export function formatEventDate(value: string | number | Date): string {
	const d = toDate(value);
	if (!isValid(d)) return "—";
	return `${formatDay(d)}, ${formatTime(d)}`;
}

export function formatWeekday(value: string | number | Date): string {
	const d = toDate(value);
	return isValid(d) ? weekdayFmt.format(d) : "";
}

export function isSameDay(a: string | Date, b: string | Date): boolean {
	const x = toDate(a);
	const y = toDate(b);
	return startOfDay(x).getTime() === startOfDay(y).getTime();
}

// plural(5, ["игрок", "игрока", "игроков"]) → «игроков»
export function plural(n: number, forms: [string, string, string]): string {
	const abs = Math.abs(Math.trunc(n));
	const mod10 = abs % 10;
	const mod100 = abs % 100;
	if (mod100 >= 11 && mod100 <= 14) return forms[2];
	if (mod10 === 1) return forms[0];
	if (mod10 >= 2 && mod10 <= 4) return forms[1];
	return forms[2];
}

export const formatAge = (age: number) => `${age} ${plural(age, ["год", "года", "лет"])}`;

export function greeting(date = new Date()): string {
	const hour = date.getHours();
	if (hour >= 5 && hour < 12) return "Доброе утро";
	if (hour >= 12 && hour < 18) return "Добрый день";
	if (hour >= 18 && hour < 23) return "Добрый вечер";
	return "Доброй ночи";
}

export function todayLabel(date = new Date()): string {
	const s = new Intl.DateTimeFormat("ru-RU", { weekday: "long", day: "numeric", month: "long" }).format(date);
	return s.charAt(0).toUpperCase() + s.slice(1);
}
