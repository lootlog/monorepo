import type { BingoBoardSummaryResponseDto } from "@lootlog/client/main";
import { MetaItem } from "@/components/common/meta-item";
import { WorkspaceListTile } from "@/components/common/workspace-list-tile";
import { Progress } from "@lootlog/ui/components/progress";
import { Badge } from "@lootlog/ui/components/badge";
import { Button } from "@lootlog/ui/components/button";
import { Link } from "@tanstack/react-router";
import { upperFirst } from "es-toolkit";
import { Grid3x3, Settings2, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import { BINGO_STATUS_BADGE_VARIANT } from "./bingo-status";

type BingoListTileProps = {
  readonly guildId: string;
  readonly board: BingoBoardSummaryResponseDto;
  readonly canManage: boolean;
};

export const BingoListTile = ({
  guildId,
  board,
  canManage,
}: BingoListTileProps) => {
  const { t } = useTranslation();
  const totalTileCount = board.size * board.size;

  return (
    <WorkspaceListTile
      title={board.name}
      icon={Grid3x3}
      link={{
        to: "/$guildId/bingo/$boardId",
        params: { guildId, boardId: board.id },
      }}
      status={
        <Badge variant={BINGO_STATUS_BADGE_VARIANT[board.status]} size="sm">
          {t(`bingo.status.${board.status}`)}
        </Badge>
      }
      metadata={
        <>
          <span className="min-w-0 wrap-anywhere">
            {board.world ? upperFirst(board.world) : t("bingo.stats.worldAny")}{" "}
            · {t(`bingo.mode.${board.mode}`)} ·{" "}
            {t("bingo.boardSize.value", { size: board.size })}
          </span>
          <MetaItem icon={Users} label={t("bingo.stats.participants")}>
            {board.participantCount}
          </MetaItem>
        </>
      }
      summary={
        <div className="flex items-center gap-3 text-xs tabular-nums @min-[62rem]/tile:justify-end">
          <span className="sr-only">{t("bingo.stats.yourProgress")}</span>
          <Progress
            aria-hidden="true"
            className="min-w-0 flex-1 @min-[62rem]/tile:max-w-44 motion-reduce:[&_[data-slot=progress-indicator]]:transition-none"
            value={(100 * board.viewerCompletedTiles) / totalTileCount}
            variant={
              board.viewerCompletedTiles === totalTileCount
                ? "ready"
                : "default"
            }
          />
          <span className="text-muted-foreground @min-[62rem]/tile:min-w-16 @min-[62rem]/tile:text-right">
            {t("bingo.units.tiles", {
              done: board.viewerCompletedTiles,
              total: totalTileCount,
            })}
          </span>
          <span className="border-s ps-3 text-right font-semibold @min-[62rem]/tile:min-w-20">
            {t("bingo.units.points", { points: board.viewerTotalPoints })}
          </span>
        </div>
      }
      actions={
        canManage && (
          <Button
            variant="ghost"
            size="icon-sm"
            nativeButton={false}
            aria-label={t("bingo.editNamed", { name: board.name })}
            title={t("bingo.editNamed", { name: board.name })}
            render={
              <Link
                to="/$guildId/bingo/$boardId/edit"
                params={{ guildId, boardId: board.id }}
              />
            }
          >
            <Settings2 className="size-4 text-muted-foreground" />
          </Button>
        )
      }
    />
  );
};
