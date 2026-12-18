import { cn } from "cn";
import { cloneElement, type ReactElement, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

type NavigationItem = {
  id: string;
  label: string;
  icon: LucideIcon;
  active: boolean;
  badge?: number | boolean;
  render: ReactElement<{
    className?: string;
    children?: ReactNode;
    "aria-current"?: "page";
  }>;
};

type MobileNavigationProps = {
  ariaLabel: string;
  items: readonly NavigationItem[];
};

export function MobileNavigation({ ariaLabel, items }: MobileNavigationProps) {
  return (
    <nav
      data-slot="mobile-navigation"
      aria-label={ariaLabel}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-sidebar-border bg-sidebar pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="grid h-[var(--mobile-navigation-height,3.75rem)] auto-cols-fr grid-flow-col">
        {items.map(({ id, label, icon: Icon, render, active, badge }) => (
          <li key={id} className="min-w-0">
            {cloneElement(
              render,
              {
                "aria-current": active ? "page" : undefined,
                className: cn(
                  "flex size-full min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg text-2xs font-medium leading-tight outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                  active ? "text-primary" : "text-muted-foreground",
                ),
              },
              <>
                <span
                  className={cn(
                    "relative flex h-7 w-12 items-center justify-center rounded-full",
                    active && "bg-primary/10",
                  )}
                >
                  <Icon aria-hidden="true" className="size-5" />
                  {Boolean(badge) && (
                    <span
                      className={cn(
                        "absolute top-0 right-0 rounded-full bg-primary text-primary-foreground",
                        badge === true
                          ? "size-2"
                          : "min-w-4 px-1 text-2xs font-semibold tabular-nums",
                      )}
                    >
                      {badge !== true && badge}
                    </span>
                  )}
                </span>
                <span className="max-w-full truncate">{label}</span>
              </>,
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}
