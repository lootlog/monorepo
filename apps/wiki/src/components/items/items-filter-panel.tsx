import { FILTER_PILL_CLASS } from "@lootlog/ui/lib/filter-pill";
import { toggleVariants } from "@lootlog/ui/lib/toggle-variants";
import { EquipmentGrid } from "@/components/equipment/equipment-grid";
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
import { levelWindowPresets } from "@/lib/level-brackets";
import { FilterTile } from "@/components/filter-tile";
import {
  FILTER_ROW_CLASS,
  TriStateFilter,
} from "@/components/common/tri-state-filter";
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

const PILL_WRAP = "flex flex-wrap gap-1.5";

export function ItemsFilterPanel({
  search,
  onChange,
  hasCreatorItems,
  isForSlot = false,
}: ItemsFilterPanelProps) {
  const listFilter = (
    key:
      | "professions"
      | "rarities"
      | "bonuses"
      | "bosses"
      | "stats"
      | "withoutStats"
      | "types",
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
  const withoutStats = listFilter("withoutStats");
  const types = listFilter("types");

  const toggleStat =
    (value: string, isWithout: boolean) => (pressed: boolean) => {
      const [own, other] = isWithout
        ? [withoutStats, stats]
        : [stats, withoutStats];

      const ownValues = pressed
        ? [...own.values, value]
        : own.values.filter((current) => current !== value);

      const otherValues = other.values.filter((current) => current !== value);

      onChange(
        isWithout
          ? { withoutStats: joinList(ownValues), stats: joinList(otherValues) }
          : { stats: joinList(ownValues), withoutStats: joinList(otherValues) },
      );
    };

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
          <EquipmentGrid
            size="sm"
            className="mx-auto"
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
                      toggleVariants({ variant: "outline" }),
                      FILTER_PILL_CLASS,
                      "size-full p-0 aria-pressed:text-primary",
                    )}
                  >
                    <EquipmentSlotIcon slot={slot.id} className="size-5" />
                  </button>
                </Hint>
              );
            }}
          />
        </FilterSection>
      )}

      {isForSlot ? null : (
        <FilterSection
          title={t("filters.profession")}
          count={professions.count}
          onClear={professions.clear}
          defaultOpen
        >
          <div className={PILL_WRAP}>
            {PROFESSION_SHORTNAMES.map((value) => (
              <FilterTile
                key={value}
                label={t(`filters.professions.${value}`)}
                pressed={professions.isPressed(value)}
                onPressedChange={professions.toggle(value)}
              />
            ))}
          </div>
        </FilterSection>
      )}

      <LevelFilterSection
        presets={levelWindowPresets(({ level, min }) =>
          t("filters.levelWindow", { level, min }),
        )}
        presetsLabel={t("filters.levelWindows")}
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
          <div className={PILL_WRAP}>
            {RARITY_OPTIONS.map((value) => {
              const rarity = resolveItemRarity(value);

              return (
                <FilterTile
                  key={value}
                  label={t(`itemRarity.${value}`)}
                  pressed={rarities.isPressed(value)}
                  onPressedChange={rarities.toggle(value)}
                  className={LOOT_RARITY_PILL_CLASS[rarity]}
                />
              );
            })}
          </div>
        </FilterSection>
      )}

      <FilterSection
        title={t("filters.bonuses")}
        count={bonuses.count}
        onClear={bonuses.clear}
      >
        <div className={PILL_WRAP}>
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
        title={t("filters.availability")}
        count={
          (search.events ? 1 : 0) +
          (world ? 1 : 0) +
          (search.retired ? 1 : 0) +
          (search.source ? 1 : 0)
        }
        onClear={() =>
          onChange({ events: "", world: "", retired: "", source: "" })
        }
        defaultOpen
      >
        <div className="flex flex-col gap-2">
          {!isForSlot && (hasCreatorItems || search.source) ? (
            <TriStateFilter
              label={t("filters.creatorRow")}
              value={search.source}
              hidden="catalog"
              only="creator"
              onChange={(source) => onChange({ source })}
            />
          ) : null}
          <TriStateFilter
            label={t("filters.eventsRow")}
            value={search.events}
            hidden="exclude"
            only="only"
            onChange={(events) => onChange({ events })}
          />
          <TriStateFilter
            label={t("filters.retiredRow")}
            value={search.retired}
            hidden="exclude"
            only="only"
            onChange={(retired) => onChange({ retired })}
          />
          <div className={FILTER_ROW_CLASS}>
            <span id={worldLabelId} className="text-xs text-muted-foreground">
              {t("filters.worldRow")}
            </span>
            <Select
              value={search.world}
              onValueChange={(value) => onChange({ world: value ?? "" })}
              items={worldItems}
            >
              <SelectTrigger
                size="sm"
                className="w-full"
                aria-labelledby={worldLabelId}
              >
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
              <p className="col-span-2 text-xs text-muted-foreground">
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
        title={t("filters.bosses")}
        count={bosses.count}
        onClear={bosses.clear}
      >
        <div className={PILL_WRAP}>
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
        <div className={PILL_WRAP}>
          {STAT_OPTIONS.map((value) => (
            <FilterTile
              key={value}
              label={t(`filters.statOptions.${value}`)}
              pressed={stats.isPressed(value)}
              onPressedChange={toggleStat(value, false)}
            />
          ))}
        </div>
      </FilterSection>

      <FilterSection
        title={t("filters.withoutStats")}
        count={withoutStats.count}
        onClear={withoutStats.clear}
      >
        <div className={PILL_WRAP}>
          {STAT_OPTIONS.map((value) => (
            <FilterTile
              key={value}
              label={t(`filters.statOptions.${value}`)}
              pressed={withoutStats.isPressed(value)}
              onPressedChange={toggleStat(value, true)}
              className="aria-pressed:border-destructive/50 aria-pressed:bg-destructive/10 aria-pressed:text-destructive aria-pressed:line-through"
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
          <div className={PILL_WRAP}>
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
            />
            {OTHER_TYPE_OPTIONS.map((value) => (
              <FilterTile
                key={value}
                label={t(`itemType.${value}`)}
                pressed={types.isPressed(value)}
                onPressedChange={toggleOtherType(value)}
              />
            ))}
          </div>
        </FilterSection>
      )}
    </div>
  );
}
