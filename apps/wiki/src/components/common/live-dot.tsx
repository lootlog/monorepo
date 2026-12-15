import { cn } from "cn";

export function LiveDot({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("relative grid size-4 place-items-center", className)}
    >
      <span className="absolute inset-0 animate-ping rounded-full bg-primary/40 motion-reduce:hidden" />
      <span className="size-2 rounded-full bg-primary" />
    </span>
  );
}
