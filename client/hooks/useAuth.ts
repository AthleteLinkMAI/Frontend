import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { api, ApiError, refreshAccessToken } from "@/lib/apiClient";
import { isApiStatus } from "@/lib/errors";
import { tokenStorage } from "@/lib/tokenStorage";


export const ME_QUERY_KEY = ["auth-user"] as const;

// Переход в react-router идёт через startTransition, и после выхода ProtectedRoute успевал отправить на /login
// раньше, чем открывалась главная. Сразу после выхода или удаления аккаунта он ведёт на главную
let signedOutAt = 0;
export const justSignedOut = () => Date.now() - signedOutAt < 3000;
const PROFILE_WAIT_ATTEMPTS = 12;


export type MessagePolicy = "NO_ONE" | "ONLY_FRIENDS" | "EVERYBODY";

export type UserRole = "ADMIN" | "MODERATOR" | "USER";


// Ответ GET /user/me: age считает profile-service, birthdate нужна форме настроек
export interface User {
	id: string;
	nickname: string;
	name: string | null;
	surname: string | null;
	email: string;
	isVerified: boolean;
	role: UserRole;
	messagePolicy: MessagePolicy;
	age: number;
	birthdate: string;
}


interface RegisterPayload {
	nickname: string;
	name: string | null;
	surname: string | null;
	email: string;
	password: string;
	birthdate: string;
}


// auth-service не удаляет учётную запись, пока у неё остаются refresh-токены (внешний ключ в БД), —
// поэтому сначала завершаем все сеансы. Access-токен при этом продолжает действовать до удаления
async function deleteAccount() {
	await api.delete<void>("session/all");
	await api.delete<void>("user");
}


async function fetchMe(): Promise<User | null> {
	// После перезагрузки access-токена в памяти нет — восстанавливаем его по refresh-cookie
	if (!tokenStorage.getAccess() && !(await refreshAccessToken())) {
		return null;
	}
	return (await api.get<User>("user/me")) ?? null;
}


export function useAuth() {
	const queryClient = useQueryClient();
	const navigate = useNavigate();

	//MOCK
	// const user = {
	// 		id: "Azaza_id",
	// 		nickname: "Azaza",
	// 		name: "Олег",
	// 		surname: "Тинькоф",
	// 		email: "oleg@mail,com",
	// 		isVerified: true,
	// 		age: 23,
	// 		birthdate: "2026-10-27",
	// 	};

	const { data: user, isLoading, refetch } = useQuery({
		queryKey: ME_QUERY_KEY,
		queryFn: fetchMe,
		retry: false,
		// useAuth() вызывают многие компоненты: без этого refresh и /user/me дёргались бы на каждом монтировании и фокусе вкладки
		staleTime: Infinity,
	});

	//Выход при 401
	useEffect(() => {
		const onLogout = () => {
			tokenStorage.clear();
			queryClient.setQueryData(ME_QUERY_KEY, null);
		};
		window.addEventListener("auth:logout", onLogout);
		return () => window.removeEventListener("auth:logout", onLogout);
	}, [queryClient]);


	const login = useCallback(
		async (email, password) => {
			await api.post<{}>(
				"auth/login",
				{ "email": email, "password": password },
				{ skipAuth: true }
			);

			const access = await refreshAccessToken();
			if (!access) {
				throw new ApiError(500, {
					code: "NO_ACCESS_TOKEN",
					message: "The server did not issue an access token",
				});
			}

			const me = await queryClient.fetchQuery({
				queryKey: ME_QUERY_KEY,
				queryFn: fetchMe,
				// Профиль новому пользователю profile-service создаёт через Kafka — после регистрации ждём его несколько секунд
				retry: (failureCount, error) => isApiStatus(error, 404) && failureCount < PROFILE_WAIT_ATTEMPTS,
				retryDelay: 700,
			});

			if (!me) {
				throw new ApiError(500, {
					code: "NO_USER",
					message: "Failed to load user after login",
				})
			}

			return me;
		},
		[queryClient]
	);

	
	const register = useCallback(
		async (payload: RegisterPayload) => {
			await api.post<void>("user", payload, {
				skipAuth: true,
			});
			try {
				await login(payload.email, payload.password);
			} catch (err) {
				if (!isApiStatus(err, 404) || !tokenStorage.getAccess()) throw err;
				// auth-service проверяет только почту, а профиль с занятым никнеймом profile-service не создаёт.
				// Откатываем регистрацию, чтобы почту можно было использовать снова
				await deleteAccount().catch(() => undefined);
				tokenStorage.clear();
				queryClient.setQueryData(ME_QUERY_KEY, null);
				throw new ApiError(409, {
					code: "PROFILE_NOT_CREATED",
					message: "User with this nickname already exists",
				});
			}
		},
		[login, queryClient]
	);


	const logoutUser = useCallback(async () => {
		try {
			await api.delete<void>("auth/logout");
		} catch {
			//Неважно
		} finally {
			signedOutAt = Date.now();
			tokenStorage.clear();
			queryClient.setQueryData(ME_QUERY_KEY, null);
			navigate("/", { replace: true });
		}
	}, [navigate, queryClient]);


	const sendPasswordResetCode = useCallback((email: string) => {
		return api.post<void>(
			"verification/send-password-reset-code",
			email,
			{ skipAuth: true },
		);
	}, []);


	const confirmPasswordReset = useCallback((email: string, code: string) => {
		return api.post<void>(
			"verification/password-reset",
			{"email": email, "code": code},
			{ skipAuth: true },
		);
	}, []);


	const changePassword = useCallback((oldPassword: string, newPassword: string) => {
		return api.put<void>(
			"user/password",
			{"oldPassword": oldPassword, "newPassword": newPassword}
		);
	}, []);


	const changeEmail = useCallback((email: string) => {
		return api.put<void>(
			"user/email",
			email,
		);
	}, []);


	const updateUser = useCallback(
		async (
			nickname: string,
			name: string | null,
			surname: string | null,
			birthdate: string,
			messagePolicy?: MessagePolicy,
		) => {
			await api.put<void>("user",
				{
					"nickname": nickname,
					"name": name,
					"surname": surname,
					"birthdate": birthdate,
					// обязателен в profile-service — передаём текущую настройку пользователя
					"messagePolicy": messagePolicy ?? queryClient.getQueryData<User>(ME_QUERY_KEY)?.messagePolicy,
				});
			await queryClient.invalidateQueries({ queryKey: ME_QUERY_KEY });
		},
		[queryClient]
	)

	const deleteUser = useCallback(async () => {
		await deleteAccount();
		signedOutAt = Date.now();
		tokenStorage.clear();
		queryClient.setQueryData(ME_QUERY_KEY, null);
		queryClient.invalidateQueries({queryKey: ME_QUERY_KEY});
		navigate("/", { replace: true });
	}, [queryClient, navigate]);

	return {
		user,
		isLoading,
		isAuth: !!user,
		login,
		register,
		logoutUser,
		refetchUser: refetch,
		sendPasswordResetCode,
		confirmPasswordReset,
		changePassword,
		changeEmail,
		updateUser,
		deleteUser
	};
	
	// return {
	// 	user,
	// 	isLoading: false,
	// 	isAuth: !!user,
	// 	login: (data: any) => {console.log("login:", data)},
	// 	register: (data: any) => {console.log("register:", data)},
	// 	logoutUser: () => {console.log("logout")},
	// 	refetchUser: (data: any) => {console.log("refetch:", data)},
	// 	sendPasswordResetCode: (data: any) => {console.log("sendPasswordResetCode:", data)},
	// 	confirmPasswordReset: (data: any) => {console.log("confirmPasswordReset:", data)},
	// 	changePassword: (...data: any) => {console.log("changePassword:", data)},
	// 	changeEmail: (data: any) => {console.log("changeEmail:", data)},
	// 	updateUser: (...data: any) => {console.log("updateUser:", data)},
	// 	deleteUser: () => {console.log("deleteUser: null")},
	// };
}