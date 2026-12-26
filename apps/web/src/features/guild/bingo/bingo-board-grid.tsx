import { BingoEmptyCell } from "./bingo-empty-cell";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "cn";
import { BingoTileDetails } from "./bingo-tile-details";
import { computeTileViewState } from "./bingo-tile-view";
import {
  bingoCoordKey,
  bingoGridCoords,
  findBingoLootCollectionGaps,
  findBingoCompletedLineCoordKeys,
  indexBingoTilesByCoord,
} from "@lootlog/domain/bingo";
import type {
  BingoLootCollectionEntry,
  BingoBoardDetailResponseDtoMemberProgressItem,
  BingoBoardDetailResponseDtoTilesItem,
  BingoBoardSummaryResponseDtoMode,
} from "@lootlog/client/main";
import { BingoBoardCell } from "./bingo-board-cell";

type BingoBoardGridProps = {
  readonly tiles: ReadonlyArray<BingoBoardDetailResponseDtoTilesItem>;
  readonly mode: BingoBoardSummaryResponseDtoMode;
  readonly size: number;
  readonly pointsPerTile: number;
  readonly selectedMemberId: number;
  readonly progressByTileId: ReadonlyMap<
    string,
    BingoBoardDetailResponseDtoMemberProgressItem
  >;
  readonly lootCollection?: ReadonlyArray<BingoLootCollectionEntry> | null;
  readonly list?: boolean;
  readonly editable?: boolean;
  readonly selectedCoord?: {
    readonly row: number;
    readonly col: number;
  } | null;
  readonly onSelectCell?: (
    row: number,
    col: number,
    tile: BingoBoardDetailResponseDtoTilesItem | null,
  ) => void;
};

export const BingoBoardGrid = ({
  tiles,
  mode,
  size,
  pointsPerTile,
  selectedMemberId,
  progressByTileId,
  lootCollection = null,
  list = false,
  editable = false,
  selectedCoord = null,
  onSelectCell,
}: BingoBoardGridProps) => {
  const { t } = useTranslation();
  const [detailId, setDetailId] = useState<string | null>(null);

  const tileByCoord = indexBingoTilesByCoord(tiles);

  const coordsInCompletedLine = findBingoCompletedLineCoordKeys(
    { mode, size },
    selectedMemberId,
    tiles,
    (tile) => (progressByTileId.get(tile.id)?.completedAt ?? null) !== null,
  );

  return (
    <div
      data-slot="bingo-grid"
      className={cn("grid gap-2", !list && size > 4 && "max-sm:gap-1")}
      style={{
        gridTemplateColumns: `repeat(${list ? 1 : size},minmax(0,1fr))`,
      }}
    >
      {bingoGridCoords(size).map((coord) => {
        const { row, col } = coord;
        const key = bingoCoordKey(coord);
        const tile = tileByCoord.get(key) ?? null;

        const selected =
          selectedCoord?.row === row && selectedCoord.col === col;

        const cellClass = "@container/cell min-w-0";

        if (!tile)
          return (
            <div key={key} className={cellClass}>
              <BingoEmptyCell
                row={row}
                col={col}
                editable={editable}
                isSelected={selected}
                onSelect={
                  editable && onSelectCell
                    ? () => onSelectCell(row, col, null)
                    : undefined
                }
              />
            </div>
          );

        const view = computeTileViewState(tile, {
          mode,
          pointsPerTile,
          selectedMemberId,
          progress: progressByTileId.get(tile.id) ?? null,
          editable,
          isInCompletedLine: coordsInCompletedLine.has(key),
          t,
        });

        const gap =
          lootCollection !== null &&
          tile.condition.kind === "LOOT" &&
          findBingoLootCollectionGaps(tile.condition, { npcs: lootCollection })
            .length > 0;

        const select = () => onSelectCell?.(row, col, tile);

        return (
          <div className={cellClass} key={key}>
            <BingoBoardCell
              row={row}
              col={col}
              tile={tile}
              list={list}
              view={view}
              editable={editable}
              isSelected={selected}
              hasLootCollectionGap={gap}
              onSelect={editable ? select : () => setDetailId(tile.id)}
            />
            {detailId === tile.id && (
              <BingoTileDetails
                tile={tile}
                view={view}
                hasLootCollectionGap={gap}
                onClose={() => setDetailId(null)}
                onCorrect={
                  onSelectCell
                    ? () => {
                        setDetailId(null);
                        select();
                      }
                    : undefined
                }
              />
            )}
          </div>
        );
      })}
    </div>
  );
};
