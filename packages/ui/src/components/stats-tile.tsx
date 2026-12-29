import { ThemedIcon } from "./themed-icon";
import { cn } from "cn";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export const STATS_TILE_CELL_CLASS =
  "min-w-0 border-r border-b border-sidebar-border";

type StatsTileProps = {
  icon?: LucideIcon;
  media?: ReactNode;
  label: string;
  value: ReactNode;
  detail?: ReactNode;
  className?: string;
};

export const StatsTile = ({
  icon,
  media,
  label,
  value,
  detail,
  className,
}: StatsTileProps) => (
  <div
    data-slot="stats-tile"
    className={cn("@container flex flex-col", STATS_TILE_CELL_CLASS, className)}
  >
    <div className="flex flex-1 flex-col items-start gap-3 p-4 @[16rem]:flex-row @[16rem]:items-center group-data-[layout=summary]/tiles:flex-row group-data-[layout=summary]/tiles:items-center group-data-[layout=summary]/tiles:@max-[16rem]:gap-2 group-data-[layout=summary]/tiles:@max-[16rem]:px-3 group-data-[layout=summary]/tiles:py-3">
      {media ??
        (icon && (
          <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 group-data-[layout=summary]/tiles:@max-[16rem]:size-8">
            <ThemedIcon
              icon={icon}
              className="size-5 text-primary"
              aria-hidden="true"
            />
          </div>
        ))}
      <div className="flex min-w-0 max-w-full flex-col gap-0.5">
        <div className="truncate text-xs font-medium text-muted-foreground group-data-[layout=summary]/tiles:whitespace-normal">
          {label}
        </div>
        <div className="line-clamp-2 text-2xl leading-7 font-semibold break-words tabular-nums group-data-[layout=summary]/tiles:@max-[16rem]:text-lg group-data-[layout=summary]/tiles:@max-[16rem]:leading-6">
          {value}
        </div>
        <div className="min-h-4 truncate text-xs text-muted-foreground group-data-[layout=summary]/tiles:whitespace-normal group-data-[layout=summary]/tiles:wrap-anywhere">
          {detail}
        </div>
      </div>
    </div>
  </div>
);
