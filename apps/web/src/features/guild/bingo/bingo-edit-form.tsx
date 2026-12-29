import { toNonNegativeInteger } from "@/utils/to-non-negative-integer";
import { BingoEditRulesSection } from "./bingo-edit-rules-section";
import { BingoGeneralFields } from "./bingo-general-fields";
import { buildStarterBingoTiles } from "@lootlog/domain/bingo";
import {
  useReplaceBingoTiles,
  useUpdateBingoBoard,
  type BingoBoardDetailResponseDto,
  type BingoBoardDetailResponseDtoTilesItem,
  type ReplaceBingoTilesDtoTilesItem,
} from "@lootlog/client/main";
import { UnsavedChangesBar } from "@/components/ui/unsaved-changes-bar";
import { BandSection } from "@lootlog/ui/components/band-section";
import { Button } from "@lootlog/ui/components/button";
import { ScrollArea } from "@lootlog/ui/components/scroll-area";
import { LIST_TILE_INSET_CLASS } from "@lootlog/ui/lib/list-tile";
import { toast } from "@lootlog/ui/lib/toast";
import { cn } from "cn";
import { isEqual, sortBy } from "es-toolkit";
import { Sparkles } from "lucide-react";
import { useId, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { BingoBoardGrid } from "./bingo-board-grid";
import {
  toSettingsDefaults,
  type BingoSettingsFormValues,
} from "./bingo-settings-form";

import { BingoPointsFields } from "./bingo-points-fields";
import { BingoTileEditorDialog } from "./bingo-tile-editor-dialog";

const toEditableTiles = (
  tiles: ReadonlyArray<BingoBoardDetailResponseDtoTilesItem>,
): ReplaceBingoTilesDtoTilesItem[] =>
  tiles.map((tile) => ({
    row: tile.row,
    col: tile.col,
    title: tile.title,
    description: tile.description,
    points: tile.points,
    condition: tile.condition,
  }));

const sortByCoord = (tiles: ReadonlyArray<ReplaceBingoTilesDtoTilesItem>) =>
  sortBy(tiles, ["row", "col"]);

const isInsideBoard =
  (size: number) => (tile: { readonly row: number; readonly col: number }) =>
    tile.row < size && tile.col < size;

type BingoEditFormProps = {
  readonly guildId: string;
  readonly boardId: string;
  readonly data: BingoBoardDetailResponseDto;
  readonly onInvalidate: () => Promise<void>;
};

export const BingoEditForm = ({
  guildId,
  boardId,
  data,
  onInvalidate,
}: BingoEditFormProps) => {
  const { t } = useTranslation();
  const fieldId = useId();
  const updateBoard = useUpdateBingoBoard();
  const replaceTiles = useReplaceBingoTiles();

  const savedSettings = toSettingsDefaults(data);

  const form = useForm<BingoSettingsFormValues>({
    values: savedSettings,
    resetOptions: { keepFieldsRef: true },
  });

  const [mode, size, pointsPerTile] = useWatch({
    control: form.control,
    name: ["mode", "size", "pointsPerTile"],
  });

  const savedTiles = toEditableTiles(data.tiles);
  const [draftTiles, setDraftTiles] = useState(savedTiles);

  const [editingCell, setEditingCell] = useState<{
    readonly row: number;
    readonly col: number;
  } | null>(null);

  const structureLocked =
    data.memberProgress.length > 0 || data.leaderboard.length > 0;

  const visibleTiles = draftTiles.filter(isInsideBoard(size));
  const removedTileCount = draftTiles.length - visibleTiles.length;

  const tilesDirty = !isEqual(sortByCoord(draftTiles), sortByCoord(savedTiles));

  const isDirty = form.formState.isDirty || tilesDirty;

  const sizeHint = structureLocked
    ? t("bingo.boardSize.locked")
    : removedTileCount > 0
      ? t("bingo.boardSize.shrinkWarning", { count: removedTileCount, size })
      : null;

  const onSubmit = async (values: BingoSettingsFormValues) => {
    try {
      if (form.formState.isDirty) {
        await updateBoard.mutateAsync({
          pathParams: { guildId, boardId },
          data: {
            name: values.name.trim(),
            description: values.description.trim() || null,
            world: values.world.trim() || null,
            mode: values.mode,
            size: values.size,
            status: values.status,
            pointsPerTile: toNonNegativeInteger(values.pointsPerTile),
            pointsPerLine: toNonNegativeInteger(values.pointsPerLine),
            firstCompleterBonus: toNonNegativeInteger(
              values.firstCompleterBonus,
            ),
            blackoutBonus: toNonNegativeInteger(values.blackoutBonus),
          },
        });
      }

      if (tilesDirty) {
        await replaceTiles.mutateAsync({
          pathParams: { guildId, boardId },
          data: { tiles: visibleTiles },
        });
      }

      await onInvalidate();
      toast.success(t("bingo.toasts.updated"));
    } catch {
      toast.error(t("bingo.toasts.error"));
    }
  };

  const handleLoadStarter = () => {
    setDraftTiles(
      buildStarterBingoTiles(size).map((tile) => ({
        row: tile.row,
        col: tile.col,
        title: tile.title,
        description: tile.description,
        points: null,
        condition: tile.condition,
      })),
    );
  };

  const previewTiles: BingoBoardDetailResponseDtoTilesItem[] = visibleTiles.map(
    (tile) => ({
      id: `${tile.row}:${tile.col}`,
      boardId,
      row: tile.row,
      col: tile.col,
      title: tile.title,
      description: tile.description ?? null,
      points: tile.points ?? null,
      conditionKind: tile.condition.kind,
      condition: tile.condition,
      lockedByMemberId: null,
      lockedByMember: null,
      lockedAt: null,
      completedByCount: 0,
      viewerProgress: null,
    }),
  );

  const editingTile = editingCell
    ? (draftTiles.find(
        (tile) => tile.row === editingCell.row && tile.col === editingCell.col,
      ) ?? null)
    : null;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <ScrollArea data-under-top-bar className="min-h-0 flex-1">
        <h1 className="sr-only">
          {t("bingo.editNamed", { name: data.board.name })}
        </h1>

        <form className="pb-24" onSubmit={form.handleSubmit(onSubmit)}>
          <BandSection
            id="bingo-settings-general"
            title={t("bingo.editSections.general")}
          >
            <BingoGeneralFields
              name={form.register("name", {
                required: true,
                validate: (value) => value.trim().length > 0,
              })}
              world={form.register("world")}
              description={form.register("description")}
            />
          </BandSection>

          <BingoEditRulesSection
            form={form}
            fieldId={fieldId}
            structureLocked={structureLocked}
            sizeHint={sizeHint}
          />

          <BandSection
            id="bingo-settings-scoring"
            title={t("bingo.editSections.scoring")}
          >
            <BingoPointsFields
              inputFor={(name) => form.register(name, { valueAsNumber: true })}
            />
          </BandSection>

          <BandSection
            id="bingo-settings-tiles"
            title={t("bingo.editSections.tiles")}
            description={t("bingo.board.clickToConfigure")}
            count={t("bingo.units.tileFraction", {
              done: visibleTiles.length,
              total: size * size,
            })}
            trailing={
              <Button
                type="button"
                variant="ghost"
                size="sm"
                icon={<Sparkles className="size-4" />}
                onClick={handleLoadStarter}
              >
                {t("bingo.actions.loadStarterBoard")}
              </Button>
            }
            tiled
          >
            <div className={cn("py-4", LIST_TILE_INSET_CLASS)}>
              <BingoBoardGrid
                tiles={previewTiles}
                mode={mode}
                size={size}
                pointsPerTile={toNonNegativeInteger(pointsPerTile)}
                selectedMemberId={0}
                progressByTileId={new Map()}
                lootCollection={data.lootCollection}
                editable
                selectedCoord={editingCell}
                onSelectCell={(row, col) => setEditingCell({ row, col })}
              />
            </div>
          </BandSection>

          <UnsavedChangesBar
            isDirty={isDirty}
            isSubmitting={form.formState.isSubmitting}
            onReset={() => {
              form.reset(savedSettings);
              setDraftTiles(savedTiles);
            }}
          />
        </form>
      </ScrollArea>

      {editingCell ? (
        <BingoTileEditorDialog
          key={`${editingCell.row}:${editingCell.col}`}
          guildId={guildId}
          boardId={boardId}
          lootCollection={data.lootCollection}
          open
          row={editingCell.row}
          col={editingCell.col}
          initialTile={editingTile}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) setEditingCell(null);
          }}
          onSave={(updatedTile) => {
            setDraftTiles((previous) => [
              ...previous.filter(
                (tile) =>
                  tile.row !== updatedTile.row || tile.col !== updatedTile.col,
              ),
              updatedTile,
            ]);
          }}
          onClear={() => {
            setDraftTiles((previous) =>
              previous.filter(
                (tile) =>
                  tile.row !== editingCell.row || tile.col !== editingCell.col,
              ),
            );
          }}
        />
      ) : null}
    </div>
  );
};
