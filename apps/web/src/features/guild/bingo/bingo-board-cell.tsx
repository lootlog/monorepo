import type { computeTileViewState } from "./bingo-tile-view";
import type { BingoBoardDetailResponseDtoTilesItem } from "@lootlog/client/main";

import { cn } from "cn";

import { CheckCircle2, Lock, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { BINGO_CONDITION_KINDS } from "./bingo-condition-kinds";

import { BingoTileProgress } from "./bingo-tile-progress";
import { formatBingoConditionSummary } from "./bingo-condition-summary";

type BingoBoardCellProps = {
  readonly row: number;
  readonly col: number;
  readonly tile: BingoBoardDetailResponseDtoTilesItem;
  readonly view: ReturnType<typeof computeTileViewState>;
  readonly list: boolean;
  readonly editable: boolean;
  readonly isSelected: boolean;

  readonly hasLootCollectionGap: boolean;
  readonly onSelect: () => void;
};

export function BingoBoardCell({
  row,
  col,
  tile,
  view,
  list,
  editable,
  isSelected,
  hasLootCollectionGap,
  onSelect,
}: BingoBoardCellProps) {
  const { t } = useTranslation();
  const summary = formatBingoConditionSummary(tile.condition, t);
  const coordinate = t("bingo.board.coord", { row: row + 1, col: col + 1 });
  const Icon = BINGO_CONDITION_KINDS[tile.conditionKind].icon;

  return (
    <button
      type="button"
      aria-label={[
        coordinate,
        tile.title,
        summary,
        t("bingo.units.points", { points: view.tilePoints }),
        !editable && view.progressLabel,
        tile.lockedByMember?.name,
        hasLootCollectionGap && t("bingo.lootCollection.cellWarning"),
      ]
        .filter(Boolean)
        .join(", ")}
      aria-haspopup="dialog"
      onClick={onSelect}
      className={cn(
        "focus-ring cursor-pointer flex h-full w-full min-w-0 flex-col justify-between gap-2 rounded-lg border p-3 text-left motion-safe:transition-colors @max-[10rem]/cell:gap-1.5 @max-[10rem]/cell:p-2 @max-[5.5rem]/cell:items-center @max-[5.5rem]/cell:justify-center @max-[5.5rem]/cell:gap-1 @max-[5.5rem]/cell:p-1 @max-[5.5rem]/cell:min-h-14",
        list
          ? "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 py-2 @min-[32rem]/cell:grid-cols-[minmax(0,1fr)_10rem]"
          : "@min-[10rem]/cell:min-h-32",
        view.cardClass,
        isSelected && "border-primary ring-1 ring-primary",
      )}
    >
      <div
        className={cn(
          "flex items-center justify-between gap-1",
          list && "col-start-1 row-start-1 justify-start gap-3",
        )}
      >
        <span className="inline-flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
          <Icon
            className={cn(
              "size-4 shrink-0",
              (view.isCompletedBySelected ||
                view.isLockedByOther ||
                hasLootCollectionGap) &&
                "@max-[5.5rem]/cell:hidden",
            )}
          />
          <span className="@max-[12rem]/cell:hidden">{coordinate}</span>
        </span>
        <div className="flex items-center gap-1">
          {hasLootCollectionGap ? (
            <span
              className="inline-flex text-signal-timer"
              title={t("bingo.lootCollection.cellWarning")}
            >
              <TriangleAlert aria-hidden className="size-3.5" />
              <span className="sr-only">
                {t("bingo.lootCollection.cellWarning")}
              </span>
            </span>
          ) : null}
          {view.isCompletedBySelected ? (
            <CheckCircle2 className="size-4 text-signal-ready" />
          ) : view.isLockedByOther ? (
            <Lock className="size-3.5 text-muted-foreground" />
          ) : null}
          <span className="text-xs font-medium tabular-nums text-muted-foreground @max-[7rem]/cell:hidden">
            {t("bingo.units.points", { points: view.tilePoints })}
          </span>
        </div>
      </div>

      <div
        className={cn(
          "space-y-1 @max-[5.5rem]/cell:hidden",
          list && "col-start-1 row-start-2",
        )}
      >
        <div className="wrap-anywhere text-sm font-semibold leading-snug text-foreground @max-[10rem]/cell:line-clamp-2 @max-[10rem]/cell:text-xs">
          {tile.title}
        </div>
        <div className="wrap-anywhere text-xs leading-4 text-muted-foreground @max-[10rem]/cell:hidden">
          {summary}
        </div>
      </div>

      {editable ? (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span className="@min-[12rem]/cell:hidden">{coordinate}</span>
          <span className="@max-[10rem]/cell:hidden">
            {t("bingo.board.clickToConfigure")}
          </span>
        </div>
      ) : (
        <BingoTileProgress
          list={list}
          compactLabel={view.compactLabel}
          isStreak={view.isStreak}
          progressLabel={view.progressLabel}
          isCompleted={view.isCompletedBySelected}
          fillWidth={view.fillWidth}
          lockedByName={tile.lockedByMember?.name}
        />
      )}
    </button>
  );
}
