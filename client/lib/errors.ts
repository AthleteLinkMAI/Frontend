import { ApiError } from "@/lib/apiClient";

type Translation = string | ((match: RegExpMatchArray) => string);

// Сервисы отвечают по-английски — переводим известные сообщения для пользователя
const KNOWN_MESSAGES: [RegExp, Translation][] = [
	// chat-service
	[/does not accept private messages/i, "Пользователь закрыл личные сообщения"],
	[/accepts messages from friends only/i, "Пользователь принимает сообщения только от друзей"],
	[/cannot message yourself/i, "Нельзя написать самому себе"],
	[/not a participant of the activity request/i, "Чат доступен только принятым участникам игры"],
	[/not a member of the chat/i, "Вы не участник этого чата"],
	[/message must be non-blank/i, "Сообщение не может быть пустым или длиннее 512 символов"],
	[/messageId is required/i, "Выберите сообщение, на которое жалуетесь"],
	[/reported message does not belong/i, "Это сообщение написал другой пользователь"],
	[/^message not found/i, "Сообщение не найдено"],
	[/^report not found/i, "Жалоба не найдена"],
	[/moderator or admin role required/i, "Нужны права модератора или администратора"],
	// core-service
	[/registration for this request is closed/i, "Регистрация на эту игру закрыта"],
	[/registration can only be changed/i, "Регистрацию можно менять только до начала игры"],
	[/already full/i, "Свободных мест больше нет"],
	[/request to join is already pending/i, "Ваша заявка уже ждёт решения организатора"],
	[/you are already a participant/i, "Вы уже участвуете в этой игре"],
	[/kicked from this request and cannot rejoin/i, "Организатор исключил вас из этой игры"],
	[/kicked from this request/i, "Вы исключены из этой игры"],
	[/user is already kicked/i, "Игрок уже исключён"],
	[/organizer cannot kick themselves/i, "Нельзя исключить самого себя"],
	[/not enough players to start/i, "Недостаточно принятых игроков, чтобы начать игру"],
	[/only a planned request can be started/i, "Начать можно только запланированную игру"],
	[/organizer cannot leave/i, "Организатор не может покинуть игру — её можно только отменить"],
	[/only the organizer|not organizer/i, "Это может сделать только организатор"],
	[/join request has already been decided/i, "По этой заявке уже принято решение"],
	[/join requests can only be/i, "Заявки рассматриваются только до начала игры"],
	[/join request not found/i, "Заявка не найдена — возможно, её уже отозвали"],
	[/new requests cannot be created for this sport/i, "По этому виду спорта пока нельзя создавать игры"],
	[/players count for (.+) must be between (\d+) and (\d+)/i, (m) => `${m[1]}: от ${m[2]} до ${m[3]} игроков`],
	[/cannot set maxPlayers below/i, "Мест не может быть меньше, чем участников и заявок"],
	[/event date must be in the future/i, "Время игры уже прошло — выберите будущее"],
	[/title is too long/i, "Название не длиннее 100 символов"],
	[/description is too long/i, "Описание не длиннее 500 символов"],
	[/title cannot be blank/i, "Добавьте название игры"],
	[/address is required/i, "Укажите адрес"],
	[/cannot join this request/i, "Присоединиться можно только до начала игры"],
	[/cannot leave this request/i, "Покинуть игру можно только до её начала"],
	[/can only edit requests/i, "Изменить игру можно только до её начала"],
	[/cannot kick participants/i, "Исключать игроков можно только до начала игры"],
	[/target user is not a participant/i, "Пользователь не участвует в этой игре"],
	[/you are not a participant/i, "Вы не участвуете в этой игре"],
	[/^(activity )?request not found/i, "Игра не найдена"],
	[/^sport not found/i, "Вид спорта не найден"],
	[/request state conflicts with action/i, "Действие недоступно в текущем статусе игры"],
	// game-service
	[/result for this round already exists/i, "Результат этого раунда уже записан"],
	[/game is already finished/i, "Игра уже завершена"],
	[/already voted differently/i, "Вы уже проголосовали иначе"],
	[/voting is closed/i, "Голосование по этому раунду закрыто"],
	[/only players in this round may vote/i, "Голосовать могут только игроки этого раунда"],
	[/only an admin can handle disputed/i, "Спорные раунды разбирает администратор"],
	[/only a disputed round can be resolved/i, "Этот раунд уже не оспаривается"],
	[/round number exceeds/i, "Все запланированные раунды уже сыграны"],
	[/round contains a player outside/i, "В раунде указан игрок не из этой игры"],
	[/cannot appear twice/i, "Игрок указан в раунде дважды"],
	// auth-service
	[/impossible to ban an admin/i, "Администратора нельзя заблокировать"],
	[/impossible to promote a user to an admin/i, "Назначить администратора нельзя"],
	[/^user is banned/i, "Аккаунт заблокирован"],
	[/^user not found/i, "Пользователь не найден"],
	[/nickname already exists/i, "Этот никнейм уже занят"],
	[/user with this email already exists/i, "Эта почта уже зарегистрирована"],
	[/password reset code already exists/i, "Код уже отправлен — проверьте почту"],
	[/password must be at least 8/i, "Пароль должен быть не короче 8 символов"],
	[/username must be between 3 and 30/i, "Никнейм — от 3 до 30 символов"],
	[/invalid email format/i, "Некорректный адрес почты"],
	[/invalid verification code/i, "Неверный код подтверждения"],
	[/verification code has expired/i, "Срок действия кода истёк — запросите новый"],
	[/session has ended/i, "Сессия завершилась — войдите снова"],
];

const BY_STATUS: Record<number, string> = {
	400: "Проверьте введённые данные",
	401: "Сессия истекла — войдите снова",
	403: "Недостаточно прав для этого действия",
	404: "Не найдено",
	409: "Действие сейчас недоступно",
	413: "Слишком большой запрос",
	429: "Слишком много запросов — попробуйте чуть позже",
};

/**
 * Понятный русский текст ошибки. `byStatus` уточняет общие статусы для конкретного действия,
 * например 404 при входе — «неверный email или пароль».
 */
export function errorMessage(
	err: unknown,
	fallback = "Что-то пошло не так. Попробуйте ещё раз.",
	byStatus: Partial<Record<number, string>> = {},
): string {
	if (err instanceof ApiError) {
		const raw = err.message ?? "";
		for (const [pattern, text] of KNOWN_MESSAGES) {
			const match = raw.match(pattern);
			if (match) return typeof text === "function" ? text(match) : text;
		}
		if (byStatus[err.status]) return byStatus[err.status]!;
		if (err.status >= 500) return "Сервис временно недоступен. Попробуйте позже.";
		return BY_STATUS[err.status] ?? fallback;
	}
	if (err instanceof TypeError) {
		return "Нет соединения с сервером. Проверьте интернет.";
	}
	return fallback;
}

export const isApiStatus = (err: unknown, status: number) =>
	err instanceof ApiError && err.status === status;
