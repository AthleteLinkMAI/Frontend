import { Toaster as Sonner } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = (props: ToasterProps) => (
	<Sonner
		theme="dark"
		position="top-center"
		closeButton
		className="toaster group"
		toastOptions={{
			classNames: {
				toast:
					"group toast group-[.toaster]:rounded-2xl group-[.toaster]:border-border group-[.toaster]:bg-popover group-[.toaster]:text-foreground group-[.toaster]:shadow-2xl",
				title: "group-[.toast]:font-semibold",
				description: "group-[.toast]:text-muted-foreground",
				actionButton: "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground",
				cancelButton: "group-[.toast]:bg-muted group-[.toast]:text-muted-foreground",
				success: "group-[.toaster]:[&_[data-icon]]:text-success",
				error: "group-[.toaster]:[&_[data-icon]]:text-destructive",
			},
		}}
		{...props}
	/>
);

export { Toaster };
