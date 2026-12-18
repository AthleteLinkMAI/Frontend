import "./global.css";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route } from "react-router-dom";

import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ConfirmProvider } from "@/components/common/ConfirmProvider";
import { AppShell } from "@/components/layout/AppShell";
import { PourRoutes } from "@/components/transition/PourRoutes";
import ErrorBoundary from "@/components/ErrorBoundary";
import ProtectedRoute from "@/components/ProtectedRoute";
import { ApiError } from "@/lib/apiClient";
import Index from "./pages/Index";
import Login from "./pages/Login";
import Register from "./pages/Register";
import PasswordResetRequest from "./pages/PasswordResetRequest";
import PasswordResetConfirm from "./pages/PasswordResetConfirm";
import Profile from "./pages/Profile";
import PublicProfile from "./pages/PublicProfile";
import Requests from "./pages/Requests";
import Settings from "./pages/Settings";
import AllRequests from "./pages/AllRequests";
import RequestData from "./pages/RequestData";
import CreateRequest from "./pages/CreateRequest";
import Leaderboard from "./pages/Leaderboard";
import { AdminGuard, AdminIndex, RequireRole } from "./pages/admin/AdminRoutes";
import DisputesPage from "./pages/admin/DisputesPage";
import ReportsPage from "./pages/admin/ReportsPage";
import UsersPage from "./pages/admin/UsersPage";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient({
	defaultOptions: {
		queries: {
			// 4xx не исправится повтором — повторяем только сетевые и серверные ошибки
			retry: (failureCount, error) =>
				!(error instanceof ApiError && error.status < 500) && failureCount < 2,
		},
	},
});

export const App = () => (
	<QueryClientProvider client={queryClient}>
		<TooltipProvider delayDuration={300}>
			<Toaster />
			<BrowserRouter
				basename={import.meta.env.BASE_URL.replace(/\/$/, "")}
				future={{
					v7_startTransition: true,
					v7_relativeSplatPath: true,
				}}
			>
				<ConfirmProvider>
					<ErrorBoundary>
						<PourRoutes>
							<Route path="/" element={<Index />} />
							<Route path="/login" element={<Login />} />
							<Route path="/register" element={<Register />} />
							<Route path="/password-reset" element={<PasswordResetRequest />} />
							<Route path="/password-reset/confirm" element={<PasswordResetConfirm />} />

							<Route element={<ProtectedRoute />}>
								<Route element={<AppShell />}>
									<Route path="/requests" element={<AllRequests />} />
									<Route path="/requests/create" element={<CreateRequest />} />
									<Route path="/requests/:id" element={<RequestData />} />
									<Route path="/my-requests" element={<Requests />} />
									<Route path="/leaderboard" element={<Leaderboard />} />
									<Route path="/profile" element={<Profile />} />
									<Route path="/user/:userId" element={<PublicProfile />} />
									<Route path="/settings" element={<Settings />} />
									<Route path="/admin" element={<AdminGuard />}>
										<Route index element={<AdminIndex />} />
										<Route
											path="disputes"
											element={
												<RequireRole roles={["ADMIN"]}>
													<DisputesPage />
												</RequireRole>
											}
										/>
										<Route path="reports" element={<ReportsPage />} />
										<Route path="users" element={<UsersPage />} />
									</Route>
								</Route>
							</Route>

							<Route path="*" element={<NotFound />} />
						</PourRoutes>
					</ErrorBoundary>
				</ConfirmProvider>
			</BrowserRouter>
		</TooltipProvider>
	</QueryClientProvider>
);
