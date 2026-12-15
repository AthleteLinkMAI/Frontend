import { api } from "./apiClient";

export interface Usernames {
	id: string;
	nickname: string;
}

export async function resolveUsernames(
	ids: string[]
): Promise<Record<string, string>> {
	if (ids.length === 0) return {};
	const data = await api.get<Usernames[]>(`user?userIds=${ids.join(",")}`);
	return Object.fromEntries(data.map((u) => [u.id, u.nickname]));
}