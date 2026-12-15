import { Link } from "react-router-dom";
import { AlertTriangle, CalendarDays, Settings } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Callout } from "@/components/common/Callout";
import { ProfileSkeleton, ProfileView } from "@/components/profile/ProfileView";
import { useAuth } from "@/hooks/useAuth";
import { useProfileCommon } from "@/hooks/usePublicProfile";
import { errorMessage } from "@/lib/errors";

export default function Profile() {
	const { user } = useAuth();
	const common = useProfileCommon(user?.id);

	if (!user || common.isPending) return <ProfileSkeleton />;

	if (common.isError) {
		return (
			<Callout variant="destructive" icon={<AlertTriangle />} title="Не удалось загрузить профиль">
				<p>{errorMessage(common.error)}</p>
				<Button variant="link" size="sm" className="mt-1" onClick={() => common.refetch()}>
					Повторить
				</Button>
			</Callout>
		);
	}

	return (
		<div className="animate-fade-in-up">
			<ProfileView
				userId={user.id}
				common={common.data}
				isSelf
				actions={
					<>
						<Button asChild variant="secondary">
							<Link to="/my-requests">
								<CalendarDays />
								Мои игры
							</Link>
						</Button>
						<Button asChild>
							<Link to="/settings">
								<Settings />
								Редактировать
							</Link>
						</Button>
					</>
				}
			/>
		</div>
	);
}
