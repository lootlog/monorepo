import { isBingoTileLockedForMember } from "@lootlog/domain/bingo";
import type {
  BingoBoardDetailResponseDtoMemberProgressItem,
  BingoBoardDetailResponseDtoTilesItem,
  BingoBoardSummaryResponseDtoMode,
} from "@lootlog/client/main";
import { Badge } from "@lootlog/ui/components/badge";
import { cn } from "cn";
import type { TFunction } from "i18next";
import { CheckCircle2, Lock, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { BINGO_CONDITION_KINDS } from "./bingo-condition-kinds";
import { BingoEmptyCell } from "./bingo-empty-cell";
import { BingoTileProgress } from "./bingo-tile-progress";
import { formatBingoConditionSummary } from "./bingo-condition-summary";

type BingoBoardCellProps = {
  readonly row: number;
  readonly col: number;
  readonly tile: BingoBoardDetailResponseDtoTilesItem | null;
  readonly mode: BingoBoardSummaryResponseDtoMode;
  readonly pointsPerTile: number;
  readonly selectedMemberId: number;
  readonly progress: BingoBoardDetailResponseDtoMemberProgressItem | null;
  readonly editable: boolean;
  readonly isSelected: boolean;
  readonly isInCompletedLine: boolean;
  readonly hasLootCollectionGap: boolean;
  readonly onSelectCell?: (
    row: number,
    col: number,
    tile: BingoBoardDetailResponseDtoTilesItem | null,
  ) => void;
};

const computeTileViewState = (
  tile: BingoBoardDetailResponseDtoTilesItem,
  options: {
    readonly mode: BingoBoardSummaryResponseDtoMode;
    readonly pointsPerTile: number;
    readonly selectedMemberId: number;
    readonly progress: BingoBoardDetailResponseDtoMemberProgressItem | null;
    readonly editable: boolean;
    readonly isInCompletedLine: boolean;
    readonly t: TFunction;
  },
) => {
  const {
    mode,
    pointsPerTile,
    selectedMemberId,
    progress,
    editable,
    isInCompletedLine,
    t,
  } = options;

  const targetCount = tile.condition.targetCount;
  const currentCount = progress?.currentCount ?? 0;

  const isLockedByOther = isBingoTileLockedForMember(
    mode,
    tile,
    selectedMemberId,
  );

  const isCompletedBySelected =
    progress !== null && progress.completedAt !== null && !isLockedByOther;

  const percent =
    targetCount > 0
      ? Math.min(100, Math.round((currentCount / targetCount) * 100))
      : 0;

  const isStreak =
    tile.condition.kind === "BATTLE" && tile.condition.metric === "WIN_STREAK";

  const progressLabel = isCompletedBySelected
    ? t("bingo.board.completed")
    : isStreak
      ? t("bingo.board.streak", { current: currentCount, target: targetCount })
      : t("bingo.board.progress", {
          current: currentCount,
          target: targetCount,
        });

  const cardClass =
    !editable && isInCompletedLine && isCompletedBySelected
      ? "border-signal-ready/80 bg-signal-ready/15"
      : isCompletedBySelected
        ? "border-signal-ready/50 bg-signal-ready/10"
        : isLockedByOther
          ? "border-border/50 bg-muted/40 opacity-70"
          : "border-border bg-card hover:border-primary/50 hover:bg-accent/30";

  return {
    isLockedByOther,
    isCompletedBySelected,
    isStreak,
    progressLabel,
    cardClass,
    tilePoints: tile.points ?? pointsPerTile,
    fillWidth: isCompletedBySelected ? 100 : percent,
  };
};

export const BingoBoardCell = ({
  row,
  col,
  tile,
  mode,
  pointsPerTile,
  selectedMemberId,
  progress,
  editable,
  isSelected,
  isInCompletedLine,
  hasLootCollectionGap,
  onSelectCell,
}: BingoBoardCellProps) => {
  const { t } = useTranslation();

  if (!tile) {
    return (
      <BingoEmptyCell
        row={row}
        col={col}
        editable={editable}
        isSelected={isSelected}
        onSelect={onSelectCell ? () => onSelectCell(row, col, null) : undefined}
      />
    );
  }

  const coordinate = t("bingo.board.coord", { row: row + 1, col: col + 1 });
  const Icon = BINGO_CONDITION_KINDS[tile.conditionKind].icon;

  const view = computeTileViewState(tile, {
    mode,
    pointsPerTile,
    selectedMemberId,
    progress,
    editable,
    isInCompletedLine,
    t,
  });

  return (
    <button
      type="button"
      disabled={!onSelectCell}
      onClick={() => onSelectCell?.(row, col, tile)}
      className={cn(
        "focus-ring group relative flex min-h-32 flex-col justify-between gap-2 rounded-lg border p-3 text-left transition-colors",
        onSelectCell && "cursor-pointer",
        view.cardClass,
        isSelected && "border-primary ring-1 ring-primary",
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <span className="inline-flex min-w-0 items-center gap-1 text-xs font-medium wrap-anywhere text-muted-foreground">
          <Icon className="size-3.5 shrink-0" />
          <span>{t(`bingo.conditionKind.${tile.conditionKind}`)}</span>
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
          <Badge variant="outline" size="sm" className="shrink-0">
            {t("bingo.units.points", { points: view.tilePoints })}
          </Badge>
        </div>
      </div>

      <div className="space-y-1">
        <div className="wrap-anywhere text-sm font-semibold leading-snug text-foreground">
          {tile.title}
        </div>
        <div className="wrap-anywhere text-xs leading-tight text-muted-foreground">
          {formatBingoConditionSummary(tile.condition, t)}
        </div>
      </div>

      {editable ? (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>{coordinate}</span>
          <span>{t("bingo.board.clickToConfigure")}</span>
        </div>
      ) : (
        <BingoTileProgress
          coordinate={coordinate}
          isStreak={view.isStreak}
          progressLabel={view.progressLabel}
          isCompleted={view.isCompletedBySelected}
          fillWidth={view.fillWidth}
          lockedByName={tile.lockedByMember?.name}
        />
      )}
    </button>
  );
};
