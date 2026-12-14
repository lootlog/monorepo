import { EquipmentSlotIcon } from "@/components/equipment/equipment-slot-icon";
import { useId } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@lootlog/ui/components/select";
import { resolveItemRarity } from "@lootlog/domain/item-rarity";
import { LOOT_RARITY_PILL_CLASS } from "@lootlog/ui/lib/item-rarity-colors";
import { cn } from "cn";
import { EquipmentGrid } from "@/components/equipment/equipment-grid";
import { t } from "@/i18n/messages";
import {
  EQUIPMENT_SLOTS,
  findEquipmentSlotById,
} from "@lootlog/domain/equipment-slots";
import { ITEM_TYPE_OPTIONS, RARITY_OPTIONS } from "@/lib/item-options";
import { PROFESSION_SHORTNAMES } from "@lootlog/domain/profession";
import {
  BOSS_OPTIONS,
  effectiveScope,
  EVENT_OPTIONS,
  SOURCE_OPTIONS,
  type ItemsSearch,
  joinList,
  splitList,
  STAT_OPTIONS,
} from "@/lib/items-search";
import { SEARCHABLE_LEGENDARY_BONUSES } from "@/lib/legendary-bonuses";
import {
  findMargonemWorld,
  MARGONEM_WORLDS,
} from "@lootlog/domain/margonem-worlds";
import { FilterSection } from "@/components/common/filter-section";
import { LevelFilterSection } from "@/components/common/level-filter-section";
import { FilterTile } from "@/components/filter-tile";
import { PRODUCT_LOCALE } from "@lootlog/domain/locale";
import { Hint } from "@/components/common/hint";

type ItemsFilterPanelProps = {
  search: ItemsSearch;
  onChange: (change: Partial<ItemsSearch>) => void;
  hasCreatorItems: boolean;
  isForSlot?: boolean;
};

const OTHER_TYPE_OPTIONS = ITEM_TYPE_OPTIONS.filter(
  (type) => !EQUIPMENT_SLOTS.some((slot) => slot.types.includes(type)),
);

const TILE_GRID = "grid grid-cols-2 gap-1.5";

export function ItemsFilterPanel({
  search,
  onChange,
  hasCreatorItems,
  isForSlot = false,
}: ItemsFilterPanelProps) {
  const listFilter = (
    key: "professions" | "rarities" | "bonuses" | "bosses" | "stats" | "types",
  ) => {
    const values = splitList(search[key]);

    return {
      values,
      count: values.length,
      clear: () => onChange({ [key]: "" }),
      isPressed: (value: string) => values.includes(value),
      toggle: (value: string) => (pressed: boolean) =>
        onChange({
          [key]: joinList(
            pressed
              ? [...values, value]
              : values.filter((current) => current !== value),
          ),
        }),
    };
  };

  const professions = listFilter("professions");
  const rarities = listFilter("rarities");
  const bonuses = listFilter("bonuses");
  const bosses = listFilter("bosses");
  const stats = listFilter("stats");
  const types = listFilter("types");

  const world = findMargonemWorld(search.world);
  const worldLabelId = useId();

  const worldItems = [
    { value: "", label: t("filters.anyWorld") },
    ...MARGONEM_WORLDS.map(({ id, name }) => ({ value: id, label: name })),
  ];

  const selectedSlot = findEquipmentSlotById(search.slot);
  const scope = effectiveScope(search);
  const isOtherScope = scope === "other" || scope === "crafting";
  const isCrafting = scope === "crafting";

  const toggleOtherType = (value: string) => (pressed: boolean) => {
    const nextTypes = joinList(
      pressed
        ? [...types.values, value]
        : types.values.filter((current) => current !== value),
    );

    if (!pressed) {
      onChange({ types: nextTypes });

      return;
    }

    const next: Partial<ItemsSearch> = { types: nextTypes, slot: "" };

    if (scope === "equipment" || scope === "crafting") {
      next.scope = "other";
    }

    onChange(next);
  };

  const selectSlot = (slotId: string, isSelected: boolean) => {
    if (isSelected) {
      onChange({ slot: "" });

      return;
    }

    const next: Partial<ItemsSearch> = { slot: slotId, types: "" };

    if (isOtherScope) {
      next.scope = search.query.trim() ? "equipment" : "";
    }

    onChange(next);
  };

  const clearOtherTypes = () => {
    const next: Partial<ItemsSearch> = { types: "" };

    if (isCrafting) {
      next.scope = "other";
    }

    onChange(next);
  };

  return (
    <div className="flex flex-col">
      {isForSlot ? null : (
        <FilterSection
          title={t("filters.slot")}
          count={selectedSlot ? 1 : 0}
          onClear={() => onChange({ slot: "" })}
          defaultOpen
        >
          <div className="flex justify-center rounded-lg border border-border/50 bg-background/50 p-3">
            <EquipmentGrid
              renderSlot={(slot) => {
                const isSelected = search.slot === slot.id;

                return (
                  <Hint label={t(`slots.${slot.id}`)}>
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      aria-label={t(`slots.${slot.id}`)}
                      onClick={() => selectSlot(slot.id, isSelected)}
                      className={cn(
                        "flex size-full items-center justify-center rounded-lg border outline-none transition-[color,background-color,border-color,box-shadow,scale] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring active:scale-95 motion-reduce:transition-none",
                        isSelected
                          ? "border-primary bg-primary/15 text-primary shadow-[0_0_14px_color-mix(in_oklab,var(--primary)_35%,transparent)]"
                          : "border-border/70 bg-card/80 text-muted-foreground hover:border-primary/50 hover:text-primary",
                      )}
                    >
                      <EquipmentSlotIcon slot={slot.id} className="size-5" />
                    </button>
                  </Hint>
                );
              }}
            />
          </div>
        </FilterSection>
      )}

      {isForSlot ? null : (
        <FilterSection
          title={t("filters.profession")}
          count={professions.count}
          onClear={professions.clear}
          defaultOpen
        >
          <div className={TILE_GRID}>
            {PROFESSION_SHORTNAMES.map((value) => (
              <FilterTile
                key={value}
                label={t(`filters.professions.${value}`)}
                pressed={professions.isPressed(value)}
                onPressedChange={professions.toggle(value)}
                centered
              />
            ))}
          </div>
        </FilterSection>
      )}

      <LevelFilterSection
        minLevel={search.minLevel}
        maxLevel={search.maxLevel}
        onChange={onChange}
      />

      {isForSlot ? null : (
        <FilterSection
          title={t("filters.rarity")}
          count={rarities.count}
          onClear={rarities.clear}
          defaultOpen
        >
          <div className={TILE_GRID}>
            {RARITY_OPTIONS.map((value) => {
              const rarity = resolveItemRarity(value);

              return (
                <FilterTile
                  key={value}
                  label={t(`itemRarity.${value}`)}
                  pressed={rarities.isPressed(value)}
                  onPressedChange={rarities.toggle(value)}
                  className={LOOT_RARITY_PILL_CLASS[rarity]}
                  centered
                />
              );
            })}
          </div>
        </FilterSection>
      )}

      {!isForSlot && (hasCreatorItems || search.source) ? (
        <FilterSection
          title={t("filters.source")}
          count={search.source ? 1 : 0}
          onClear={() => onChange({ source: "" })}
          defaultOpen
        >
          <div className={TILE_GRID}>
            {SOURCE_OPTIONS.map((value) => (
              <FilterTile
                key={value}
                label={t(`filters.sourceOptions.${value}`)}
                pressed={search.source === value}
                onPressedChange={(pressed) =>
                  onChange({ source: pressed ? value : "" })
                }
                centered
              />
            ))}
          </div>
        </FilterSection>
      ) : null}

      <FilterSection
        title={t("filters.events")}
        count={(search.events ? 1 : 0) + (world ? 1 : 0)}
        onClear={() => onChange({ events: "", world: "" })}
        defaultOpen
      >
        <div className="flex flex-col gap-3">
          <div className={TILE_GRID}>
            {EVENT_OPTIONS.map((value) => (
              <FilterTile
                key={value}
                label={t(`filters.eventOptions.${value}`)}
                pressed={search.events === value}
                onPressedChange={(pressed) =>
                  onChange({ events: pressed ? value : "" })
                }
                centered
              />
            ))}
          </div>
          <div className="flex flex-col gap-1.5">
            <span
              id={worldLabelId}
              className="text-xs font-medium text-muted-foreground"
            >
              {t("filters.world")}
            </span>
            <Select
              value={search.world}
              onValueChange={(value) => onChange({ world: value ?? "" })}
              items={worldItems}
            >
              <SelectTrigger className="w-full" aria-labelledby={worldLabelId}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {worldItems.map(({ value, label }) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {world ? (
              <p className="text-xs text-muted-foreground">
                {t("filters.worldHint", {
                  date: world.isApproximate
                    ? t("filters.worldOpenedAbout", {
                        year: world.openedOn.slice(0, 4),
                      })
                    : new Date(world.openedOn).toLocaleDateString(
                        PRODUCT_LOCALE,
                      ),
                })}
              </p>
            ) : null}
          </div>
        </div>
      </FilterSection>

      <FilterSection
        title={t("filters.retired")}
        count={search.retired ? 1 : 0}
        onClear={() => onChange({ retired: "" })}
      >
        <div className={TILE_GRID}>
          {EVENT_OPTIONS.map((value) => (
            <FilterTile
              key={value}
              label={t(`filters.retiredOptions.${value}`)}
              pressed={search.retired === value}
              onPressedChange={(pressed) =>
                onChange({ retired: pressed ? value : "" })
              }
              centered
            />
          ))}
        </div>
      </FilterSection>

      <FilterSection
        title={t("filters.bonuses")}
        count={bonuses.count}
        onClear={bonuses.clear}
        defaultOpen
      >
        <div className="flex flex-col gap-1.5">
          {SEARCHABLE_LEGENDARY_BONUSES.map(
            ({ name, icon: Icon, isUpcoming }) => (
              <FilterTile
                key={name}
                label={t(`legendaryBonus.${name}`)}
                icon={
                  <Icon
                    aria-hidden="true"
                    className="size-3.5 text-emerald-400"
                  />
                }
                pressed={bonuses.isPressed(name)}
                onPressedChange={bonuses.toggle(name)}
                lockedLabel={isUpcoming ? t("filters.upcoming") : undefined}
                className="aria-pressed:border-emerald-400/60 aria-pressed:bg-emerald-400/12"
              />
            ),
          )}
        </div>
      </FilterSection>

      <FilterSection
        title={t("filters.bosses")}
        count={bosses.count}
        onClear={bosses.clear}
      >
        <div className="flex flex-col gap-1.5">
          {BOSS_OPTIONS.map((value) => (
            <FilterTile
              key={value}
              label={t(`npcTypes.${value}`)}
              pressed={bosses.isPressed(value)}
              onPressedChange={bosses.toggle(value)}
            />
          ))}
        </div>
      </FilterSection>

      <FilterSection
        title={t("filters.stats")}
        count={stats.count}
        onClear={stats.clear}
      >
        <div className={TILE_GRID}>
          {STAT_OPTIONS.map((value) => (
            <FilterTile
              key={value}
              label={t(`filters.statOptions.${value}`)}
              pressed={stats.isPressed(value)}
              onPressedChange={stats.toggle(value)}
              centered
            />
          ))}
        </div>
      </FilterSection>

      {isForSlot ? null : (
        <FilterSection
          key={isOtherScope ? "other-types-open" : "other-types"}
          title={t("filters.otherTypes")}
          count={types.count + (isCrafting ? 1 : 0)}
          onClear={clearOtherTypes}
          defaultOpen={isOtherScope}
        >
          <div className="flex flex-col gap-1.5">
            <FilterTile
              label={t("filters.crafting")}
              pressed={isCrafting}
              onPressedChange={(pressed) =>
                onChange(
                  pressed
                    ? { scope: "crafting", slot: "", types: "" }
                    : { scope: "other" },
                )
              }
              centered
            />
            <div className={TILE_GRID}>
              {OTHER_TYPE_OPTIONS.map((value) => (
                <FilterTile
                  key={value}
                  label={t(`itemType.${value}`)}
                  pressed={types.isPressed(value)}
                  onPressedChange={toggleOtherType(value)}
                  centered
                />
              ))}
            </div>
          </div>
        </FilterSection>
      )}
    </div>
  );
}
