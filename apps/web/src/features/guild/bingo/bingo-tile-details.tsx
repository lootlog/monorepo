import { IconDialogHeader } from "@/components/common/icon-dialog-header";
import { ScrollableDialogContent } from "@/components/common/scrollable-dialog-content";
import type { BingoBoardDetailResponseDtoTilesItem } from "@lootlog/client/main";
import { Button } from "@lootlog/ui/components/button";
import { Dialog } from "@lootlog/ui/components/dialog";
import { useTranslation } from "react-i18next";
import { BINGO_CONDITION_KINDS } from "./bingo-condition-kinds";
import { formatBingoConditionSummary } from "./bingo-condition-summary";
import { BingoTileProgress } from "./bingo-tile-progress";
import type { computeTileViewState } from "./bingo-tile-view";

type BingoTileDetailsProps = {
  tile: BingoBoardDetailResponseDtoTilesItem;
  view: ReturnType<typeof computeTileViewState>;
  hasLootCollectionGap: boolean;
  onClose: () => void;
  onCorrect?: () => void;
};

export function BingoTileDetails({
  tile,
  view,
  onClose,
  onCorrect,
  hasLootCollectionGap,
}: BingoTileDetailsProps) {
  const { t } = useTranslation();

  const { condition } = tile;

  const levels =
    condition.kind === "HERO_SIGHTING"
      ? [condition.minHeroLvl, condition.maxHeroLvl]
      : condition.kind === "LOOT" || condition.kind === "KILL"
        ? [condition.minNpcLvl, condition.maxNpcLvl]
        : [];

  const rules = [
    Number.isFinite(levels[0]) &&
      t("bingo.conditionSummary.minimum", { level: levels[0] }),
    Number.isFinite(levels[1]) &&
      t("bingo.conditionSummary.maximum", { level: levels[1] }),
    condition.kind === "HERO_SIGHTING" &&
      t("bingo.tileEditor.heroSightingHint"),
    condition.kind === "BATTLE" && t(`bingo.battleMetric.${condition.metric}`),
    condition.kind === "BATTLE" && condition.battleTypes.join(", "),
    condition.kind === "BATTLE" &&
      condition.excludeFlee &&
      t(
        view.isStreak
          ? "bingo.conditionSummary.fleeReset"
          : "bingo.conditionSummary.noFlee",
      ),
  ]
    .filter(Boolean)
    .join(" · ");

  const coordinate = t("bingo.board.coord", {
    row: tile.row + 1,
    col: tile.col + 1,
  });

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <ScrollableDialogContent>
        <IconDialogHeader
          icon={BINGO_CONDITION_KINDS[tile.conditionKind].icon}
          title={tile.title}
          description={`${coordinate} · ${t("bingo.units.points", { points: view.tilePoints })}`}
        />
        <div className="min-h-0 space-y-4 overflow-auto p-5 text-sm wrap-anywhere">
          <p className="font-medium">
            {formatBingoConditionSummary(tile.condition, t)}
          </p>
          {rules && <p>{rules}</p>}
          {tile.description && (
            <p className="whitespace-pre-wrap text-muted-foreground">
              {tile.description}
            </p>
          )}
          {hasLootCollectionGap && (
            <p className="text-signal-timer">
              {t("bingo.lootCollection.cellWarning")}
            </p>
          )}
          <div className="@container/cell">
            <BingoTileProgress
              compactLabel={view.progressLabel}
              isStreak={view.isStreak}
              progressLabel={view.progressLabel}
              isCompleted={view.isCompletedBySelected}
              fillWidth={view.fillWidth}
              lockedByName={tile.lockedByMember?.name}
            />
          </div>
          {onCorrect && (
            <Button
              className="w-full"
              variant="outline"
              type="button"
              onClick={onCorrect}
            >
              {t("bingo.actions.manualOverride")}
            </Button>
          )}
        </div>
      </ScrollableDialogContent>
    </Dialog>
  );
}
