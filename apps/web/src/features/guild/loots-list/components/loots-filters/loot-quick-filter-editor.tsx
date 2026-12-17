import { useId, useState } from "react";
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
import { QuickFilterPill } from "@lootlog/ui/components/quick-filter-pill";
import {
  QUICK_FILTER_COLORS,
  type QuickFilterColor,
  isQuickFilterColor,
} from "./quick-filter-colors";
import { cn } from "cn";
import { Bookmark, Check } from "lucide-react";
import {
  isQuickFilterIcon,
  QUICK_FILTER_ICONS,
  type QuickFilterIcon,
} from "./quick-filter-icons";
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

export const LootQuickFilterEditor = ({ state, editingId, onClose }: Props) => {
  const {
    fields,
    save,
    isEmpty,
    isDuplicate,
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
  const Icon = QUICK_FILTER_ICONS[icon];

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

  const canSave = name.trim() !== "" && !isEmpty && !isDuplicate;

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col sm:max-w-3xl">
        <DialogHeader className="shrink-0 pb-4 pr-10 text-left">
          <DialogTitle>
            {editingId === null
              ? t("loots.filtersPanel.quickFilters.create")
              : t("loots.filtersPanel.editor.edit")}
          </DialogTitle>
        </DialogHeader>
        <div className="flex min-h-0 flex-col">
          <div className="grid min-h-0 overflow-y-auto overscroll-contain md:grid-cols-2 md:overflow-hidden">
            <form
              id={formId}
              className="min-w-0 space-y-5 px-4 pb-4 pt-1 md:overflow-y-auto"
              onSubmit={(event) => {
                event.preventDefault();

                if (!canSave) return;

                save(name, icon, color);
                onClose();
              }}
            >
              <div className="space-y-2">
                <Label htmlFor={id}>
                  {t("loots.filtersPanel.saveDialog.nameLabel")}
                </Label>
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
              <fieldset>
                <legend className="mb-2 text-sm font-medium">
                  {t("loots.filtersPanel.editor.icon")}
                </legend>
                <div className="grid grid-cols-6 gap-1 min-[370px]:grid-cols-8">
                  {Object.entries(QUICK_FILTER_ICONS).map(([key, Glyph]) => {
                    const label = t(`loots.filtersPanel.editor.icons.${key}`);

                    return (
                      <label key={key} title={label} className="cursor-pointer">
                        <input
                          type="radio"
                          name={id}
                          aria-label={label}
                          checked={icon === key}
                          value={key}
                          onChange={(event) => {
                            const value = event.currentTarget.value;

                            if (isQuickFilterIcon(value)) setIcon(value);
                          }}
                          className="peer sr-only"
                        />
                        <span className="flex h-9 items-center justify-center rounded-md border border-transparent text-muted-foreground hover:bg-muted peer-checked:border-primary peer-checked:bg-primary/15 peer-checked:text-primary peer-focus-visible:ring-2 peer-focus-visible:ring-ring">
                          <Glyph aria-hidden="true" className="size-4" />
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
              <fieldset>
                <legend className="mb-1 text-sm font-medium">
                  {t("loots.filtersPanel.editor.color")}
                </legend>
                <div className="grid grid-cols-9">
                  {Object.keys(QUICK_FILTER_COLORS)
                    .filter(isQuickFilterColor)
                    .map((key) => {
                      const label = t(
                        `loots.filtersPanel.editor.colors.${key}`,
                      );

                      return (
                        <label
                          key={key}
                          title={label}
                          className={cn(
                            "flex h-9 cursor-pointer items-center justify-center",
                            key === "default"
                              ? "[--primary:var(--muted-foreground)]"
                              : QUICK_FILTER_COLORS[key],
                          )}
                        >
                          <input
                            type="radio"
                            name={`${id}-color`}
                            aria-label={label}
                            checked={color === key}
                            value={key}
                            onChange={() => setColor(key)}
                            className="peer sr-only"
                          />
                          <span className="flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground ring-offset-2 ring-offset-background hover:ring-1 hover:ring-primary peer-checked:ring-2 peer-checked:ring-primary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-foreground">
                            {color === key && (
                              <Check
                                aria-hidden="true"
                                className="size-3.5"
                                strokeWidth={3}
                              />
                            )}
                          </span>
                        </label>
                      );
                    })}
                </div>
              </fieldset>
              <section
                aria-label={t("loots.filtersPanel.editor.preview")}
                className={cn(
                  "flex items-center justify-between gap-3 rounded-lg bg-sidebar p-3",
                  QUICK_FILTER_COLORS[color],
                )}
              >
                <div className="min-w-0 space-y-1">
                  <p className="text-xs text-muted-foreground">
                    {t("loots.filtersPanel.editor.expanded")}
                  </p>
                  <div className="flex w-fit max-w-full">
                    <QuickFilterPill
                      label={
                        name.trim() ||
                        t("loots.filtersPanel.saveDialog.nameLabel")
                      }
                      icon={Icon}
                      isApplied={false}
                    />
                  </div>
                </div>
                <div className="flex shrink-0 flex-col items-center gap-1">
                  <p className="text-xs text-muted-foreground">
                    {t("loots.filtersPanel.editor.collapsed")}
                  </p>
                  <span className="flex size-8 items-center justify-center text-muted-foreground">
                    <Icon
                      aria-hidden="true"
                      className={cn(
                        "size-4",
                        color !== "default" && "text-primary",
                      )}
                    />
                  </span>
                </div>
              </section>
              {!isEmpty && (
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
                              <span className="sr-only">{t(titleKey)} </span>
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
            <div className="min-w-0 bg-sidebar py-2 md:overflow-y-auto">
              <LootFilterCategories fields={fields} />
            </div>
          </div>
          <DialogFooter className="shrink-0 flex-row flex-wrap items-center justify-end p-4">
            <p
              role="status"
              className="mr-auto min-w-0 text-xs text-muted-foreground empty:sr-only max-sm:basis-full"
            >
              {isEmpty
                ? t("loots.filtersPanel.editor.empty")
                : isDuplicate
                  ? t("loots.filtersPanel.editor.duplicate")
                  : null}
            </p>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" onClick={onClose}>
                {t("loots.filtersPanel.saveDialog.cancel")}
              </Button>
              <Button type="submit" form={formId} disabled={!canSave}>
                <Bookmark aria-hidden="true" />
                {t("loots.filtersPanel.saveDialog.save")}
              </Button>
            </div>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
};
