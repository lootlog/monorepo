import type { ReactNode } from "react";

export const CENTERED_PAGE_STATE_CLASS = "w-full max-w-2xl flex-none";

export function CenteredPageState({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-[calc(100dvh-var(--portal-header-height)-var(--wiki-dock-height,0rem))] items-center justify-center py-6">
      {children}
    </div>
  );
}
