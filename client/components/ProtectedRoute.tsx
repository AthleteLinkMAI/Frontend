import { Navigate, Outlet, useLocation } from "react-router-dom";

import { LogoMark } from "@/components/common/Logo";
import { Spinner } from "@/components/common/Spinner";
import { justSignedOut, useAuth } from "@/hooks/useAuth";

export function FullScreenLoader() {
	return (
		<div className="flex min-h-dvh flex-col items-center justify-center gap-5">
			<LogoMark className="size-14 animate-float" />
			<Spinner />
		</div>
	);
}

export default function ProtectedRoute() {
	const { user, isLoading } = useAuth();
	const location = useLocation();

	if (isLoading) return <FullScreenLoader />;

	if (!user) {
		if (justSignedOut()) return <Navigate to="/" replace />;
		return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />;
	}

	return <Outlet />;
}
