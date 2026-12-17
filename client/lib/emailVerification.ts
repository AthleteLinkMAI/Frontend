// auth-service после подтверждения почты не отправляет событие в profile-service, и /user/me
// продолжает отдавать isVerified=false. Пока это не исправлено на бэкенде, запоминаем
// подтверждение, о котором узнали от auth-service, в браузере
const key = (userId: string) => `athletelink:email-verified:${userId}`;

export function rememberEmailVerified(userId: string, verified = true) {
	try {
		if (verified) localStorage.setItem(key(userId), "1");
		else localStorage.removeItem(key(userId));
	} catch {
		// localStorage недоступен — остаётся значение с сервера
	}
}

export function isEmailVerified(userId: string, serverValue?: boolean | null): boolean {
	if (serverValue) return true;
	try {
		return localStorage.getItem(key(userId)) === "1";
	} catch {
		return false;
	}
}
