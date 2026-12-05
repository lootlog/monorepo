import type { ReactNode } from "react";

export function EmptyNotice({ children }: { children: ReactNode }) {
  return (
    <p className="px-4 py-6 text-center text-sm text-pretty text-muted-foreground">
      {children}
    </p>
  );
}
