import { TileChevron } from "@/components/common/tile-chevron";
import { ThemedIcon } from "@lootlog/ui/components/themed-icon";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

type SettingsTileContentProps = {
  icon: LucideIcon;
  title: ReactNode;
  marks: ReactNode;
  children: ReactNode;
};

export const SettingsTileContent = ({
  icon,
  title,
  marks,
  children,
}: SettingsTileContentProps) => (
  <>
    <span
      aria-hidden
      className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
    >
      <ThemedIcon icon={icon} className="size-4" />
    </span>
    <span className="flex min-w-0 flex-1 flex-col gap-1">
      <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
        <span className="truncate text-sm font-semibold">{title}</span>
        {marks}
      </span>
      {children}
    </span>
    <TileChevron />
  </>
);
