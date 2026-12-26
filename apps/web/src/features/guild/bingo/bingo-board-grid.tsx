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
  editable = false,
  selectedCoord = null,
  onSelectCell,
}: BingoBoardGridProps) => {
  const tileByCoord = indexBingoTilesByCoord(tiles);

  const coordsInCompletedLine = findBingoCompletedLineCoordKeys(
    { mode, size },
    selectedMemberId,
    tiles,
    (tile) => (progressByTileId.get(tile.id)?.completedAt ?? null) !== null,
  );

  return (
    <div
      className="grid gap-2"
      style={{
        gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, max(10rem, calc((100% + 0.5rem) / ${size} - 0.5rem))), 1fr))`,
      }}
    >
      {bingoGridCoords(size).map((coord) => {
        const { row, col } = coord;
        const key = bingoCoordKey(coord);
        const tile = tileByCoord.get(key) ?? null;

        return (
          <BingoBoardCell
            key={key}
            row={row}
            col={col}
            tile={tile}
            mode={mode}
            pointsPerTile={pointsPerTile}
            selectedMemberId={selectedMemberId}
            progress={tile ? (progressByTileId.get(tile.id) ?? null) : null}
            editable={editable}
            isSelected={
              selectedCoord?.row === row && selectedCoord?.col === col
            }
            isInCompletedLine={coordsInCompletedLine.has(key)}
            hasLootCollectionGap={
              lootCollection !== null &&
              tile?.condition.kind === "LOOT" &&
              findBingoLootCollectionGaps(tile.condition, {
                npcs: lootCollection,
              }).length > 0
            }
            onSelectCell={onSelectCell}
          />
        );
      })}
    </div>
  );
};
