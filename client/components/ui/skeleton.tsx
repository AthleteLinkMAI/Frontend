import { cn } from "@/lib/utils";

function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("animate-shimmer rounded-xl bg-[linear-gradient(90deg,hsl(var(--muted))_0%,hsl(var(--muted)/0.55)_40%,hsl(var(--muted))_80%)] bg-[length:200%_100%]", className)}
      {...props}
    />
  );
}

export { Skeleton };
