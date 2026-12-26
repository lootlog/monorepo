import { WORKSPACE_LIST_TITLE_CLASS } from "@lootlog/ui/lib/list-tile";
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
        "block min-w-0 text-sm leading-5",

        className,
      )}
    >
      {showIcon && firstNpc?.icon && <NpcTile npc={firstNpc} />}
      {firstNpc && (
        <ContextMenu>
          <ContextMenuTrigger
            render={
              <span
                data-slot="loot-npc-name"

                className={cn(
                  "min-w-0 cursor-context-menu text-foreground",
                  size === "lg"
                    ? "text-base font-semibold leading-tight wrap-anywhere"
                    : WORKSPACE_LIST_TITLE_CLASS,
                )}
              />
            }
          >
            {firstNpc.name}{" "}
            {firstNpc.lvl ? (
              <span className="whitespace-nowrap text-xs font-normal text-muted-foreground">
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
            "ml-2 inline-flex h-5 align-middle w-fit shrink-0 items-center rounded-md border px-2 text-2xs font-semibold leading-none",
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
