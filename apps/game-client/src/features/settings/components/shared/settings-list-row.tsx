import { cn } from "cn";
import type { FC, ReactNode } from "react";

type SettingsListRowProps = {
  leading?: ReactNode;
  title: ReactNode;
  children?: ReactNode;
  className?: string;
};

export const SettingsListRow: FC<SettingsListRowProps> = ({
  leading,
  title,
  children,
  className,
}) => (
  <div
    className={cn(
      "ll:flex ll:min-h-9 ll:items-center ll:gap-2.5 ll:rounded-sm ll:px-2 ll:py-1.5 ll:transition-colors ll:hover:bg-white/5",
      "ll:in-[.ll-settings-list]:rounded-none ll:in-[.ll-settings-list]:first:rounded-t-sm ll:in-[.ll-settings-list]:last:rounded-b-sm ll:in-[.ll-settings-list]:not-first:border-t ll:in-[.ll-settings-list]:not-first:border-solid ll:in-[.ll-settings-list]:not-first:border-border",
      className,
    )}
  >
    {leading ? (
      <span className="ll:flex ll:shrink-0 ll:items-center">{leading}</span>
    ) : null}
    <div className="ll:min-w-0 ll:flex-1">
      <div className="ll:truncate ll:text-[13px] ll:font-semibold ll:leading-[18px] ll:text-foreground">
        {title}
      </div>
    </div>
    {children ? (
      <div className="ll:flex ll:shrink-0 ll:items-center ll:gap-1">
        {children}
      </div>
    ) : null}
  </div>
);
