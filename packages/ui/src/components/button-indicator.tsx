import type { ReactNode } from "react";
import { Spinner } from "@lootlog/ui/components/spinner";
import { cn } from "cn";

export function ButtonIndicator({
  loading,
  icon,
}: {
  loading: boolean | undefined;
  icon: ReactNode;
}) {
  return (
    <span
      aria-hidden="true"
      className="relative inline-grid size-4 shrink-0 place-items-center"
    >
      <span className={cn("inline-flex", loading && "opacity-0")}>{icon}</span>
      {loading && (
        <Spinner className="absolute size-4 motion-reduce:animate-none" />
      )}
    </span>
  );
}
