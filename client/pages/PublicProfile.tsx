import { useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { Flag, MessageCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import ProfileCard from "@/components/ProfileCard";
import { ChatSheet } from "@/components/chat/ChatSheet";
import { ReportDialog, type ReportTarget } from "@/components/reports/ReportDialog";
import { useAuth } from "@/hooks/useAuth";
import { useIsDesktop } from "@/hooks/useMediaQuery";
import { usePublicProfile } from "@/hooks/usePublicProfile";

const POLICY_LOCK: Record<string, string> = {
	NO_ONE: "Пользователь закрыл личные сообщения.",
};

export default function PublicProfile() {
	const { userId } = useParams<{ userId: string }>();
	const { data: profile, isLoading, isError } = usePublicProfile(userId);
	const [search] = useSearchParams();
	// ссылка из чата игры может сразу указать, где искать сообщение
	const activityRequestId = search.get("activityRequestId") ?? undefined;
	const { user } = useAuth();
	const isDesktop = useIsDesktop();
	const [chatOpen, setChatOpen] = useState(false);
	const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);

	const isSelf = !!user && !!userId && user.id === userId;
	const policy = profile?.common.messagePolicy;
	const nickname = profile?.common.nickname ?? "";

	return (
		<div>
			{isLoading && (
				<div className="flex items-center justify-center py-24">
					<p className="text-muted-foreground">Загрузка профиля…</p>
				</div>
			)}

			{!isLoading && (isError || !profile) && (
				<div className="flex items-center justify-center py-24">
					<p className="text-destructive">Ошибка загрузки профиля.</p>
				</div>
			)}

			{!isLoading && !isError && profile && (
				<div className="mx-auto w-full max-w-[1400px] space-y-4">
					{!isSelf && userId && (
						<div className="flex justify-end gap-2">
							<Button
								variant="ghost"
								className="text-muted-foreground hover:text-destructive"
								onClick={() => setReportTarget({ responderId: userId, responderName: `@${nickname}`, activityRequestId })}
							>
								<Flag />
								Пожаловаться
							</Button>
							<Button onClick={() => setChatOpen(true)}>
								<MessageCircle />
								Написать
							</Button>
						</div>
					)}
					<ProfileCard profile={profile} />
				</div>
			)}

			{!isSelf && userId && profile && (
				<ChatSheet
					open={chatOpen}
					onOpenChange={setChatOpen}
					side={isDesktop ? "right" : "bottom"}
					kind="private"
					targetId={userId}
					title={`@${nickname}`}
					subtitle="Личные сообщения"
					currentUserId={user?.id}
					canRead
					canWrite={policy !== "NO_ONE"}
					readOnlyReason={POLICY_LOCK[policy ?? ""]}
					names={{ [userId]: nickname, ...(user ? { [user.id]: user.nickname } : {}) }}
					emptyHint={
						policy === "ONLY_FRIENDS"
							? "Пользователь принимает сообщения только от друзей."
							: `Начните переписку с @${nickname}.`
					}
				/>
			)}

			<ReportDialog target={reportTarget} currentUserId={user?.id} onClose={() => setReportTarget(null)} />
		</div>
	);
}
