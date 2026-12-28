import { WORKSPACE_LIST_TITLE_CLASS } from "@lootlog/ui/lib/list-tile";
import { NpcTypeLabel } from "@/components/common/npc-type-label";
import { Check } from "lucide-react";
import {
  compareNpcsStrongestFirst,
  TRACKABLE_NPC_TYPES,
} from "@lootlog/domain/npc-type";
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
  NPC_TYPE_PILL_CLASS,
  npcTypeColorStyle,
} from "@lootlog/ui/lib/npc-type-colors";
import { cn } from "cn";
import type { FC } from "react";
import { useTranslation } from "react-i18next";

export type LootNpcsProps = {
  npcs: LootNpc[];
  className?: string;
  typeFilter?: { selected: string[]; toggle: (type: string) => void };
  showIcon?: boolean;
  size?: "sm" | "lg";
};

export const LootNpcs: FC<LootNpcsProps> = ({
  npcs,
  className,
  typeFilter,
  showIcon = false,
  size = "sm",
}) => {
  const compact = size === "sm";
  const { t } = useTranslation();

  const sortedNpcs = [...npcs].sort((left, right) =>
    compareNpcsStrongestFirst(
      { ...left, npcId: left.id },
      { ...right, npcId: right.id },
    ),
  );

  const firstNpc = sortedNpcs[0];

  const type = TRACKABLE_NPC_TYPES.find((value) => value === firstNpc?.type);
  const selected = type && typeFilter?.selected.includes(type);

  return (
    <span
      className={cn(
        compact
          ? "flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1"
          : "block min-w-0 text-balance text-sm leading-5",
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
                title={compact ? firstNpc.name : undefined}
                className={cn(
                  "min-w-0 cursor-context-menu text-foreground",
                  compact
                    ? cn("flex items-baseline", WORKSPACE_LIST_TITLE_CLASS)
                    : "text-base font-semibold leading-tight wrap-anywhere",
                )}
              />
            }
          >
            <span className={compact ? "truncate" : undefined}>
              {firstNpc.name}
            </span>{" "}
            {firstNpc.lvl ? (
              <span
                className={cn(
                  "whitespace-nowrap text-xs font-normal text-muted-foreground",
                  compact && "ml-1.5 shrink-0",
                )}
              >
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
      {type &&
        (typeFilter ? (
          <button
            type="button"
            data-loot-type={type}
            aria-pressed={selected}
            aria-label={t("loots.list.npcActions.filterType", {
              type: t(`npcType.${type}`),
            })}
            onClick={() => typeFilter.toggle(type)}
            className={cn(
              "relative shrink-0 inline-flex min-h-6 cursor-pointer items-center gap-1 rounded-md border border-transparent bg-(--npc-type)/10 px-1 align-middle text-[0.6875rem] font-medium leading-none focus-ring hover:bg-(--npc-type)/20 motion-safe:transition-colors aria-pressed:text-foreground",
              NPC_TYPE_PILL_CLASS,
            )}
            style={npcTypeColorStyle(type)}
          >
            <NpcTypeLabel type={type} />
            {selected && (
              <Check
                aria-hidden
                className="absolute -top-1 -right-1 size-3.5 rounded-full bg-foreground p-0.5 text-background"
              />
            )}
          </button>
        ) : (
          <span
            className={cn(
              compact ? "shrink-0" : "ml-2",
              "inline-flex h-6 items-center rounded-md border px-2 align-middle text-xs font-medium",
              NPC_TYPE_BADGE_CLASS,
            )}
            style={npcTypeColorStyle(type)}
          >
            <NpcTypeLabel type={type} />
          </span>
        ))}
    </span>
  );
};
