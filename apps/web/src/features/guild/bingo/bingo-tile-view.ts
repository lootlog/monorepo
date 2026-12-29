import { isBingoTileLockedForMember } from "@lootlog/domain/bingo";
import type {
  BingoBoardDetailResponseDtoMemberProgressItem,
  BingoBoardDetailResponseDtoTilesItem,
  BingoBoardSummaryResponseDtoMode,
} from "@lootlog/client/main";
import type { TFunction } from "i18next";

export const computeTileViewState = (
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
      ? Math.min(100, Math.floor((currentCount * 100) / targetCount))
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
      ? "border-signal-ready/50 bg-signal-ready/15"
      : isCompletedBySelected
        ? "border-signal-ready/25 bg-signal-ready/5"
        : isLockedByOther
          ? "border-border/50 bg-muted/40"
          : "border-border bg-card hover:border-primary/50 hover:bg-accent/30";

  return {
    isLockedByOther,
    isCompletedBySelected,
    isStreak,
    compactLabel: t("bingo.units.tileFraction", {
      done: currentCount,
      total: targetCount,
    }),
    progressLabel,
    cardClass,
    tilePoints: tile.points ?? pointsPerTile,
    fillWidth: isCompletedBySelected ? 100 : percent,
  };
};
