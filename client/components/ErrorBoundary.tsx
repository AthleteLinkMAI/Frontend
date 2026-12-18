import { Component, type ErrorInfo, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { Home, RotateCw, TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";

interface Props {
	children?: ReactNode;
	resetKey?: string;
}

interface State {
	error: Error | null;
}

class Boundary extends Component<Props, State> {
	public state: State = { error: null };

	public static getDerivedStateFromError(error: Error): State {
		return { error };
	}

	public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
		console.error("Uncaught render error:", error, errorInfo.componentStack);
	}

	// После перехода на другую страницу пробуем отрисовать приложение заново
	public componentDidUpdate(prevProps: Props) {
		if (this.state.error && prevProps.resetKey !== this.props.resetKey) {
			this.setState({ error: null });
		}
	}

	public render() {
		const { error } = this.state;
		if (!error) return this.props.children;
		return (
			<div className="flex min-h-dvh items-center justify-center px-5 py-12">
				<div className="surface w-full max-w-lg animate-fade-in-up p-6 text-center sm:p-8">
					<span className="mx-auto flex size-14 items-center justify-center rounded-2xl border border-destructive/30 bg-destructive/10 text-destructive">
						<TriangleAlert className="size-7" />
					</span>
					<h1 className="mt-5 font-display text-2xl font-bold">Что-то пошло не так</h1>
					<p className="mt-2 text-muted-foreground">
						Страница не смогла загрузиться. Обновите её — обычно это помогает. Если ошибка повторяется, вернитесь на главную.
					</p>
					{import.meta.env.DEV && (
						<pre className="mt-5 max-h-48 overflow-auto rounded-xl border border-border bg-background/60 p-3 text-left text-xs text-destructive">
							{error.message}
							{"\n\n"}
							{error.stack}
						</pre>
					)}
					<div className="mt-6 flex flex-wrap justify-center gap-3">
						<Button onClick={() => window.location.reload()}>
							<RotateCw />
							Обновить страницу
						</Button>
						<Button variant="secondary" asChild>
							<a href={import.meta.env.BASE_URL}>
								<Home />
								На главную
							</a>
						</Button>
					</div>
				</div>
			</div>
		);
	}
}

export default function ErrorBoundary({ children }: { children?: ReactNode }) {
	const { pathname } = useLocation();
	return <Boundary resetKey={pathname}>{children}</Boundary>;
}
