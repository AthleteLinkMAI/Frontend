import { useState } from "react";
import { Link, Navigate, useParams, useSearchParams } from "react-router-dom";
import { Flag, MessageCircle, ShieldCheck, UserX } from "lucide-react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/common/EmptyState";
import { ChatSheet } from "@/components/chat/ChatSheet";
import { isStaffRole } from "@/components/layout/nav";
import { fullNameOf, ProfileSkeleton, ProfileView } from "@/components/profile/ProfileView";
import { ReportDialog, type ReportTarget } from "@/components/reports/ReportDialog";
import { useAuth } from "@/hooks/useAuth";
import { useIsDesktop } from "@/hooks/useMediaQuery";
import { useProfileCommon } from "@/hooks/usePublicProfile";
import { errorMessage } from "@/lib/errors";

const POLICY_LOCK: Record<string, string> = {
	NO_ONE: "Пользователь закрыл личные сообщения.",
};

export default function PublicProfile() {
	const { userId } = useParams<{ userId: string }>();
	const [search] = useSearchParams();
	// ссылка из чата игры может сразу указать, где искать сообщение
	const activityRequestId = search.get("activityRequestId") ?? undefined;
	const { user } = useAuth();
	const isDesktop = useIsDesktop();
	const common = useProfileCommon(userId);
	const [chatOpen, setChatOpen] = useState(false);
	const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);

	if (user && userId && user.id === userId) return <Navigate to="/profile" replace />;
	if (common.isPending) return <ProfileSkeleton />;

	if (common.isError || !userId) {
		return (
			<div className="surface">
				<EmptyState
					icon={<UserX />}
					title="Профиль не найден"
					description={common.error ? errorMessage(common.error) : "Возможно, ссылка устарела или аккаунт удалён."}
					action={
						<Button asChild variant="secondary">
							<Link to="/leaderboard">К рейтингу игроков</Link>
						</Button>
					}
				/>
			</div>
		);
	}

	const profile = common.data;
	const policy = profile.messagePolicy;
	const nickname = profile.nickname;
	const staff = isStaffRole(user?.role);

	return (
		<div className="animate-fade-in-up">
			<ProfileView
				userId={userId}
				common={profile}
				isSelf={false}
				actions={
					<>
						<Button onClick={() => setChatOpen(true)}>
							<MessageCircle />
							Написать
						</Button>
						{staff && (
							<Button asChild variant="secondary">
								<Link to={`/admin/users?userId=${userId}`}>
									<ShieldCheck />
									Модерировать
								</Link>
							</Button>
						)}
						<Button
							variant="ghost"
							className="text-muted-foreground hover:text-destructive"
							onClick={() =>
								setReportTarget({ responderId: userId, responderName: `@${nickname}`, activityRequestId })
							}
						>
							<Flag />
							Пожаловаться
						</Button>
					</>
				}
			/>

			<ChatSheet
				open={chatOpen}
				onOpenChange={setChatOpen}
				side={isDesktop ? "right" : "bottom"}
				kind="private"
				targetId={userId}
				title={fullNameOf(profile) ?? `@${nickname}`}
				subtitle={`@${nickname} · личные сообщения`}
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

			<ReportDialog target={reportTarget} currentUserId={user?.id} onClose={() => setReportTarget(null)} />
		</div>
	);
}
