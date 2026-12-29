import { ScrollableDialogContent } from "@/components/common/scrollable-dialog-content";
import {
  BINGO_TILE_PRESETS,
  type BingoTilePreset,
} from "@lootlog/domain/bingo";
import type {
  BingoLootCollectionEntry,
  BingoBoardDetailResponseDtoTilesItemCondition,
  ReplaceBingoTilesDtoTilesItem,
} from "@lootlog/client/main";
import type { BingoTileConditionKind } from "@lootlog/schema/bingo";
import { IconDialogHeader } from "@/components/common/icon-dialog-header";
import { Button } from "@lootlog/ui/components/button";
import { Dialog, DialogFooter } from "@lootlog/ui/components/dialog";
import { Input } from "@lootlog/ui/components/input";
import { Label } from "@lootlog/ui/components/label";
import { Textarea } from "@lootlog/ui/components/textarea";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@lootlog/ui/components/dropdown-menu";
import { SlidersHorizontal, Trash2, ChevronDown, Sparkles } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { BingoConditionFields } from "./bingo-condition-fields";
import { BingoLootCollectionWarning } from "./bingo-loot-collection-warning";
import {
  BINGO_CONDITION_KINDS,
  BINGO_CONDITION_KIND_ORDER,
} from "./bingo-condition-kinds";

type BingoTileEditorDialogProps = {
  readonly guildId: string;
  readonly boardId: string;
  readonly lootCollection: ReadonlyArray<BingoLootCollectionEntry> | null;
  readonly open: boolean;
  readonly row: number;
  readonly col: number;
  readonly initialTile: ReplaceBingoTilesDtoTilesItem | null;
  readonly onOpenChange: (open: boolean) => void;
  readonly onSave: (tile: ReplaceBingoTilesDtoTilesItem) => void;
  readonly onClear: () => void;
};

export const BingoTileEditorDialog = ({
  guildId,
  boardId,
  lootCollection,
  open,
  row,
  col,
  initialTile,
  onOpenChange,
  onSave,
  onClear,
}: BingoTileEditorDialogProps) => {
  const { t } = useTranslation();
  const fieldId = useId();

  const [title, setTitle] = useState(initialTile?.title ?? "");

  const [description, setDescription] = useState(
    initialTile?.description ?? "",
  );

  const [pointsText, setPointsText] = useState(
    initialTile?.points !== null && initialTile?.points !== undefined
      ? String(initialTile.points)
      : "",
  );

  const [condition, setCondition] =
    useState<BingoBoardDetailResponseDtoTilesItemCondition>(
      initialTile?.condition ?? BINGO_CONDITION_KINDS.LOOT.defaultCondition(1),
    );

  const applyPreset = (preset: BingoTilePreset) => {
    setTitle(preset.title);
    setDescription(preset.description);
    setCondition(structuredClone(preset.condition));
  };

  const handleKindChange = (nextKind: BingoTileConditionKind) => {
    if (nextKind === condition.kind) return;

    setCondition(
      BINGO_CONDITION_KINDS[nextKind].defaultCondition(condition.targetCount),
    );
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();

    const trimmedTitle = title.trim();

    if (!trimmedTitle) return;

    const parsedPoints = pointsText.trim()
      ? Math.max(0, Math.trunc(Number(pointsText)))
      : null;

    onSave({
      row,
      col,
      title: trimmedTitle,
      description: description.trim() || null,
      points:
        parsedPoints !== null && Number.isFinite(parsedPoints)
          ? parsedPoints
          : null,
      condition,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <ScrollableDialogContent width="2xl">
        <IconDialogHeader
          icon={SlidersHorizontal}
          title={t("bingo.tileEditor.title", { row: row + 1, col: col + 1 })}
        />

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-col">
          <div className="min-h-0 space-y-4 overflow-y-auto overscroll-contain p-4 sm:p-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor={`${fieldId}-tileTitle`}>
                  {t("bingo.tileEditor.tileTitle")}
                </Label>
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <Button type="button" size="sm" variant="outline">
                        <Sparkles
                          aria-hidden
                          className="size-4 max-[23rem]:hidden"
                        />
                        {t("bingo.tileEditor.presets")}
                        <ChevronDown aria-hidden className="size-4" />
                      </Button>
                    }
                  />
                  <DropdownMenuContent align="end">
                    {BINGO_TILE_PRESETS.map((preset) => (
                      <DropdownMenuItem
                        key={preset.id}
                        onClick={() => applyPreset(preset)}
                      >
                        {preset.title}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              <Input
                id={`${fieldId}-tileTitle`}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder={t("bingo.tileEditor.tileTitlePlaceholder")}
                maxLength={80}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${fieldId}-tileDescription`}>
                {t("bingo.tileEditor.tileDescription")}
              </Label>
              <Textarea
                id={`${fieldId}-tileDescription`}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder={t("bingo.tileEditor.tileDescriptionPlaceholder")}
                maxLength={240}
                className="min-h-16"
                rows={2}
              />
            </div>

            <div className="space-y-2">
              <Label id={`${fieldId}-conditionKind`}>
                {t("bingo.tileEditor.conditionKind")}
              </Label>
              <div
                role="group"
                aria-labelledby={`${fieldId}-conditionKind`}
                className="flex flex-wrap gap-1.5"
              >
                {BINGO_CONDITION_KIND_ORDER.map((kind) => (
                  <Button
                    key={kind}
                    aria-pressed={condition.kind === kind}
                    type="button"
                    size="sm"
                    variant={condition.kind === kind ? "default" : "outline"}
                    onClick={() => handleKindChange(kind)}
                  >
                    {t(`bingo.conditionKind.${kind}`)}
                  </Button>
                ))}
              </div>
            </div>

            <div className="grid items-end gap-3 sm:grid-cols-2">
              {" "}
              <div className="space-y-1.5">
                <Label htmlFor={`${fieldId}-targetCount`}>
                  {t("bingo.tileEditor.targetCount")}
                </Label>
                <Input
                  id={`${fieldId}-targetCount`}
                  type="number"
                  min={1}
                  max={100000}
                  value={condition.targetCount}
                  onChange={(event) =>
                    setCondition({
                      ...condition,
                      targetCount: Math.max(1, Number(event.target.value) || 1),
                    })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={`${fieldId}-customPoints`}>
                  {t("bingo.tileEditor.customPoints")}
                </Label>
                <Input
                  id={`${fieldId}-customPoints`}
                  type="number"
                  min={0}
                  max={1000}
                  value={pointsText}
                  onChange={(event) => setPointsText(event.target.value)}
                  placeholder={t("bingo.tileEditor.customPointsPlaceholder")}
                />
              </div>
            </div>
            <BingoConditionFields
              condition={condition}
              onChange={setCondition}
            />

            {lootCollection ? (
              <BingoLootCollectionWarning
                guildId={guildId}
                boardId={boardId}
                condition={condition}
                lootCollection={lootCollection}
              />
            ) : null}
          </div>

          <DialogFooter className="border-t bg-muted/30 px-5 py-3 sm:items-center">
            {initialTile ? (
              <Button
                type="button"
                variant="ghost-destructive"
                className="sm:mr-auto"
                icon={<Trash2 className="size-4" />}
                onClick={() => {
                  onClear();
                  onOpenChange(false);
                }}
              >
                {t("bingo.actions.clearTile")}
              </Button>
            ) : null}

            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              {t("bingo.actions.cancel")}
            </Button>
            <Button type="submit" disabled={!title.trim()}>
              {t("bingo.actions.applyTile")}
            </Button>
          </DialogFooter>
        </form>
      </ScrollableDialogContent>
    </Dialog>
  );
};
