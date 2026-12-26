import type { BingoBoardSummaryResponseDto } from "@lootlog/client/main";
import { MetaItem } from "@/components/common/meta-item";
import { WorkspaceListTile } from "@/components/common/workspace-list-tile";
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
          <span className="inline-flex items-baseline gap-1.5 @min-[34rem]/tile:ml-auto">
            <span className="sr-only">{t("bingo.stats.yourProgress")}</span>
            {t("bingo.units.tiles", {
              done: board.viewerCompletedTiles,
              total: totalTileCount,
            })}
            <span aria-hidden>·</span>
            <span className="font-medium text-foreground">
              {t("bingo.units.points", { points: board.viewerTotalPoints })}
            </span>
          </span>
        </>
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
