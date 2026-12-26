import { ConfirmDialog } from "@lootlog/ui/components/confirm-dialog";
import { QuickFilterAppearance } from "./quick-filter-appearance";
import { useId, useState, type RefObject } from "react";
import { Button } from "@lootlog/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@lootlog/ui/components/dialog";
import { Input } from "@lootlog/ui/components/input";
import { Label } from "@lootlog/ui/components/label";
import type { QuickFilterColor } from "./quick-filter-colors";
import type { QuickFilterIcon } from "./quick-filter-icons";
import { cn } from "cn";
import { Bookmark } from "lucide-react";
import { useQuickFilterDraft } from "./use-quick-filter-draft";
import { LootFilterCategories } from "./loot-filter-categories";
import {
  LOOT_FILTER_SECTIONS,
  type LootFiltersState,
} from "./loot-filter-sections";

type Props = {
  state: LootFiltersState;
  editingId: string | null;
  onClose: () => void;
  finalFocus: RefObject<HTMLButtonElement | null>;
};

const selectedLabels = (
  options: readonly { value: string; label: string }[],
  values: string[],
) =>
  values.map(
    (value) => options.find((option) => option.value === value)?.label ?? value,
  );

const levelRange = (min: string, max: string) =>
  min || max ? `${min || "…"}–${max || "…"}` : "";

export const LootQuickFilterEditor = ({
  state,
  editingId,
  onClose,
  finalFocus,
}: Props) => {
  const {
    fields,
    save,
    isEmpty,
    duplicateLabel,
    invalidRange,
    changedConditions,
    initialLabel,
    initialIcon,
    initialColor,
  } = useQuickFilterDraft(state, editingId);

  const { t, filters } = fields;
  const [name, setName] = useState(initialLabel);
  const [color, setColor] = useState<QuickFilterColor>(initialColor);
  const [icon, setIcon] = useState<QuickFilterIcon>(initialIcon);
  const id = useId();
  const formId = useId();

  const summary = {
    npc: [
      ...filters.npcs,
      ...selectedLabels(fields.npcTypeOptions, filters.npcTypes),
      levelRange(filters.npcLevelMin, filters.npcLevelMax),
    ],
    item: [
      ...filters.itemNames,
      ...selectedLabels(fields.rarityOptions, filters.rarities),
      ...selectedLabels(fields.professionOptions, filters.professions),
      filters.hid && (fields.hidItem?.name ?? `#${filters.hid}`),
      levelRange(filters.itemLevelMin, filters.itemLevelMax),
    ],
    player: [
      ...filters.players,
      levelRange(filters.playerLevelMin, filters.playerLevelMax),
    ],
  };

  const [confirmClose, setConfirmClose] = useState(false);

  const dirty =
    changedConditions ||
    name.trim() !== initialLabel ||
    icon !== initialIcon ||
    color !== initialColor;

  const requestClose = () => {
    if (dirty) setConfirmClose(true);
    else onClose();
  };

  const warning = invalidRange
    ? t("loots.filtersPanel.editor.invalidRange", {
        section: t(invalidRange.titleKey),
      })
    : isEmpty
      ? t("loots.filtersPanel.editor.empty")
      : duplicateLabel !== undefined
        ? t("loots.filtersPanel.editor.duplicate", { name: duplicateLabel })
        : !name.trim()
          ? t("loots.filtersPanel.editor.missingName")
          : null;

  const canSave = !warning && dirty;
  const previewName = name.trim() || t("loots.filtersPanel.editor.previewName");

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) requestClose();
      }}
    >
      <DialogContent
        finalFocus={finalFocus}
        className="flex max-h-[calc(100dvh-2rem)] flex-col overflow-hidden max-sm:max-w-[calc(100%-1rem)] sm:max-w-[min(52rem,calc(100%-2rem))]"
      >
        <DialogHeader className="shrink-0 pb-4 text-left">
          <DialogTitle>
            {editingId === null
              ? t("loots.filtersPanel.quickFilters.create")
              : t("loots.filtersPanel.editor.edit")}
          </DialogTitle>
        </DialogHeader>
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="grid min-h-0 flex-1 overflow-y-auto overscroll-contain md:grid-cols-[0.95fr_1.05fr] md:overflow-hidden">
            <form
              id={formId}
              className="min-w-0 space-y-3 px-4 pb-4 pt-1 md:space-y-4 md:overflow-y-auto"
              onSubmit={(event) => {
                event.preventDefault();

                if (!canSave) return;

                save(name, icon, color);
                onClose();
              }}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor={id}>
                    {t("loots.filtersPanel.saveDialog.nameLabel")}
                  </Label>
                  <span
                    aria-hidden
                    className="text-xs tabular-nums text-muted-foreground"
                  >
                    {name.length}/60
                  </span>
                </div>
                <Input
                  id={id}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder={t(
                    "loots.filtersPanel.saveDialog.namePlaceholder",
                  )}
                  maxLength={60}
                  required
                />
              </div>
              <QuickFilterAppearance
                color={color}
                icon={icon}
                setColor={setColor}
                setIcon={setIcon}
                previewName={previewName}
              />
              {isEmpty ? (
                <p className="hidden text-sm leading-5 text-muted-foreground md:block">
                  {t("loots.filtersPanel.editor.hint")}
                </p>
              ) : (
                <section className="space-y-2">
                  <h3 className="text-sm font-medium">
                    {t("loots.filtersPanel.editor.conditions")}
                  </h3>
                  {LOOT_FILTER_SECTIONS.map(
                    ({ key, titleKey, icon: SectionIcon }) => {
                      const text = summary[key].filter(Boolean).join(", ");

                      return (
                        text && (
                          <p
                            key={key}
                            className="flex items-start gap-2 text-xs leading-5 text-muted-foreground"
                          >
                            <SectionIcon
                              aria-hidden="true"
                              className="mt-0.5 size-4 shrink-0"
                            />
                            <span className="wrap-anywhere">
                              <span className="mr-2 font-semibold text-foreground">
                                {t(titleKey)}
                              </span>
                              {text}
                            </span>
                          </p>
                        )
                      );
                    },
                  )}
                </section>
              )}
            </form>
            <div className="min-w-0 bg-sidebar md:overflow-y-auto">
              <LootFilterCategories fields={fields} />
            </div>
          </div>
          <DialogFooter className="shrink-0 flex-row flex-wrap items-center justify-end px-4 py-3">
            <p
              role="status"
              className={cn(
                "mr-auto min-w-0 wrap-anywhere text-xs empty:sr-only max-sm:basis-full sm:flex-1",
                invalidRange ? "text-destructive" : "text-muted-foreground",
              )}
            >
              {warning}
            </p>
            <div className="flex items-center gap-2">
              <Button type="button" variant="ghost" onClick={requestClose}>
                {t("loots.filtersPanel.saveDialog.cancel")}
              </Button>
              <Button type="submit" form={formId} disabled={!canSave}>
                <Bookmark aria-hidden="true" />
                {editingId === null
                  ? t("loots.filtersPanel.saveDialog.save")
                  : t("loots.filtersPanel.editor.saveChanges")}
              </Button>
            </div>
          </DialogFooter>
        </div>
        <ConfirmDialog
          open={confirmClose}
          onOpenChange={setConfirmClose}
          title={t("common.unsavedChanges")}
          description={t("loots.filtersPanel.editor.discardDescription")}
          cancelButtonLabel={t("loots.filtersPanel.editor.continueEditing")}
          confirmButtonLabel={t("loots.filtersPanel.editor.discard")}
          onConfirm={onClose}
        />
      </DialogContent>
    </Dialog>
  );
};
