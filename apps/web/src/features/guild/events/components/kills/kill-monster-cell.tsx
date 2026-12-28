import { npcTileData } from "@/components/tiles/npc-tile-data";
import { TextLink } from "@lootlog/ui/components/text-link";
import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { Skull } from "lucide-react";
import { useTranslation } from "react-i18next";
import { NpcTile } from "@/components/tiles/npc-tile";
import type { KillHistoryEntryHeroNpc } from "@lootlog/client/main";
import { timestampToDate } from "@/utils/date/parse-timestamp-to-date";

type KillMonsterCellProps = {
  eventId: string;
  guildId: string;
  alwaysShowsDate?: boolean;
  linksTile?: boolean;
  kill: {
    heroNpc: Pick<
      KillHistoryEntryHeroNpc,
      "npcIcon" | "npcId" | "npcName" | "npcLvl"
    >;
    heroNpcId: string;
    id: string;
    killedAt: string;
  };
};

export const KillMonsterCell = ({
  eventId,
  guildId,
  alwaysShowsDate = false,
  linksTile = false,
  kill,
}: KillMonsterCellProps) => {
  const { t } = useTranslation();

  const detailLabel = t("events.kills.openKillDetails", {
    monsterName: kill.heroNpc.npcName,
  });

  return (
    <div className="flex min-w-0 items-center gap-2">
      <span className="flex h-10 w-8 shrink-0 items-center justify-center">
        {kill.heroNpc.npcIcon ? (
          <NpcTile passive={linksTile} npc={npcTileData(kill.heroNpc)} />
        ) : (
          <Skull className="size-4 text-muted-foreground" />
        )}
      </span>
      <div className="min-w-0 flex-1">
        {linksTile ? (
          <TextLink
            aria-label={detailLabel}
            title={detailLabel}
            className="inline-flex max-w-full min-w-0 items-center text-sm before:absolute before:inset-0"
            render=<Link
              to="/$guildId/events/$eventId/heroes/$heroId/kills/$killId"
              params={{
                guildId,
                eventId,
                heroId: kill.heroNpcId,
                killId: kill.id,
              }}
            />
          >
            <span className="whitespace-normal font-semibold wrap-anywhere">
              {kill.heroNpc.npcName}
            </span>
          </TextLink>
        ) : (
          <span className="block truncate text-sm font-semibold">
            {kill.heroNpc.npcName}
          </span>
        )}
        <div
          className={cn(
            "mt-0.5 text-xs text-muted-foreground tabular-nums",
            !alwaysShowsDate && "truncate sm:hidden",
          )}
        >
          {timestampToDate(kill.killedAt)}
        </div>
      </div>
    </div>
  );
};
