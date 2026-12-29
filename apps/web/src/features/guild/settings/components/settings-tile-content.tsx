import { WORKSPACE_LIST_TITLE_CLASS } from "@lootlog/ui/lib/list-tile";
import { TileChevron } from "@/components/common/tile-chevron";
import { ThemedIcon } from "@lootlog/ui/components/themed-icon";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

type SettingsTileContentProps = {
  icon?: LucideIcon;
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
    {icon && (
      <span
        data-slot="workspace-tile-icon"
        aria-hidden
        className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground"
      >
        <ThemedIcon data-slot="settings-icon" icon={icon} className="size-4" />
      </span>
    )}
    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span className={WORKSPACE_LIST_TITLE_CLASS}>{title}</span>
      {children}
    </span>
    {marks}
    <TileChevron />
  </>
);
