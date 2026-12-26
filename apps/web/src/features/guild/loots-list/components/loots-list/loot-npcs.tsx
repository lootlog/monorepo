import { compareNpcsStrongestFirst } from "@lootlog/domain/npc-type";
import { formatLevel } from "@lootlog/domain/profession";
import { NpcTile } from "@/components/tiles/npc-tile";
import { WikiContextMenuItem } from "@/components/common/wiki-context-menu-item";
import { wikiNpcUrl } from "@lootlog/domain/wiki-links";
import type { LootNpc } from "@/lib/loots/loot-types";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuTrigger,
} from "@lootlog/ui/components/context-menu";
import {
  NPC_TYPE_BADGE_CLASS,
  npcTypeColorStyle,
} from "@lootlog/ui/lib/npc-type-colors";
import { cn } from "cn";
import type { FC } from "react";
import { useTranslation } from "react-i18next";

export type LootNpcsProps = {
  npcs: LootNpc[];
  className?: string;
  compact?: boolean;
  showIcon?: boolean;
  size?: "sm" | "lg";
};

const SPECIAL_NPC_TYPES = ["TITAN", "COLOSSUS", "HERO", "EVENT_HERO"] as const;

type SpecialNpcType = (typeof SPECIAL_NPC_TYPES)[number];

const isSpecialNpcType = (type: LootNpc["type"]): type is SpecialNpcType =>
  SPECIAL_NPC_TYPES.some((specialType) => specialType === type);

export const LootNpcs: FC<LootNpcsProps> = ({
  npcs,
  className,
  compact = false,
  showIcon = false,
  size = "sm",
}) => {
  const { t } = useTranslation();

  const sortedNpcs = [...npcs].sort((left, right) =>
    compareNpcsStrongestFirst(
      { ...left, npcId: left.id },
      { ...right, npcId: right.id },
    ),
  );

  const firstNpc = sortedNpcs[0];

  const specialNpcType =
    firstNpc && isSpecialNpcType(firstNpc.type) ? firstNpc.type : undefined;

  return (
    <span
      className={cn(
        "flex min-w-0 flex-row flex-wrap items-center gap-x-2 gap-y-1",
        compact && "flex-nowrap",
        className,
      )}
    >
      {showIcon && firstNpc?.icon && (
        <NpcTile
          npc={{
            name: firstNpc.name,
            icon: firstNpc.icon,
            lvl: firstNpc.lvl ?? undefined,
          }}
        />
      )}
      {firstNpc && (
        <ContextMenu>
          <ContextMenuTrigger
            render={
              <span
                data-slot="loot-npc-name"
                title={compact ? firstNpc.name : undefined}
                className={cn(
                  compact && "flex items-baseline",
                  "min-w-0 cursor-context-menu break-words font-semibold leading-tight text-foreground",
                  size === "lg" ? "text-base" : "text-sm",
                )}
              />
            }
          >
            <span className={compact ? "truncate" : undefined}>
              {firstNpc.name}
            </span>
            {firstNpc.lvl ? (
              <span className="ml-1.5 shrink-0 text-xs font-normal text-muted-foreground">
                {formatLevel(firstNpc.lvl, firstNpc.prof)}
              </span>
            ) : null}
          </ContextMenuTrigger>
          <ContextMenuContent className="min-w-[15rem]">
            <WikiContextMenuItem href={wikiNpcUrl(firstNpc)}>
              {t("loots.list.npcActions.showOnWiki")}
            </WikiContextMenuItem>
          </ContextMenuContent>
        </ContextMenu>
      )}
      {specialNpcType && (
        <span
          className={cn(
            "inline-flex h-5 w-fit shrink-0 items-center rounded-md border px-2 text-2xs font-semibold leading-none",
            NPC_TYPE_BADGE_CLASS,
          )}
          style={npcTypeColorStyle(specialNpcType)}
        >
          {t(`npcType.${specialNpcType}`)}
        </span>
      )}
    </span>
  );
};
