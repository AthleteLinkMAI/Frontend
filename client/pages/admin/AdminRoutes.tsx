import type { ReactNode } from "react";
import { Navigate, Outlet } from "react-router-dom";

import { adminNavFor, isStaffRole } from "@/components/layout/nav";
import { useAuth, type UserRole } from "@/hooks/useAuth";

// Раздел виден только администраторам и модераторам
export function AdminGuard() {
	const { user } = useAuth();
	if (!isStaffRole(user?.role)) return <Navigate to="/requests" replace />;
	return <Outlet />;
}

export function AdminIndex() {
	const { user } = useAuth();
	return <Navigate to={adminNavFor(user?.role)[0]?.to ?? "/requests"} replace />;
}

export function RequireRole({ roles, children }: { roles: UserRole[]; children: ReactNode }) {
	const { user } = useAuth();
	if (!user || !roles.includes(user.role)) return <Navigate to="/admin" replace />;
	return <>{children}</>;
}
