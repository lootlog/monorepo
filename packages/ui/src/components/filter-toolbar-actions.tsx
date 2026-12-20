import { cn } from "cn";
import type { ReactNode } from "react";

type FilterToolbarActionsProps = {
  mobileLayout: boolean | undefined;
  meta: ReactNode;
  createAction: ReactNode;
  children: ReactNode;
};

export const FilterToolbarActions = ({
  mobileLayout,
  meta,
  createAction,
  children,
}: FilterToolbarActionsProps) => {
  if (!children && !createAction) return null;

  return (
    <div
      data-mobile-actions={mobileLayout || undefined}
      data-toolbar-meta={Boolean(meta)}
      className={cn(
        "flex min-w-0 flex-wrap items-center empty:hidden",
        mobileLayout
          ? "mb-1 w-full justify-center gap-2"
          : "ml-auto justify-end gap-1",
      )}
    >
      {meta}
      {children}
      {createAction}
    </div>
  );
};
