import { resolveItemRarity } from "@lootlog/domain/item-rarity";
import { LOOT_RARITY_PILL_CLASS } from "@lootlog/ui/lib/item-rarity-colors";
import { t } from "@/i18n/messages";
import { RARITY_OPTIONS } from "@/lib/item-options";
import { PROFESSION_SHORTNAMES } from "@lootlog/domain/profession";
import {
  BOSS_OPTIONS,
  type ItemsSearch,
  joinList,
  splitList,
  STAT_OPTIONS,
} from "@/lib/items-search";
import { SEARCHABLE_LEGENDARY_BONUSES } from "@/lib/legendary-bonuses";
import { FilterSection } from "@/components/common/filter-section";
import { ItemsAvailabilityFilter } from "@/components/items/items-availability-filter";
import { ItemsOtherTypesFilter } from "@/components/items/items-other-types-filter";
import { ItemsSlotFilter } from "@/components/items/items-slot-filter";
import { LevelFilterSection } from "@/components/common/level-filter-section";
import { levelWindowPresets } from "@/lib/level-brackets";
import { FilterTile } from "@/components/filter-tile";

type ItemsFilterPanelProps = {
  search: ItemsSearch;
  onChange: (change: Partial<ItemsSearch>) => void;
  hasCreatorItems: boolean;
  isForSlot?: boolean;
};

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

  return (
    <div className="flex flex-col">
      {isForSlot ? null : (
        <ItemsSlotFilter search={search} onChange={onChange} />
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

      <ItemsAvailabilityFilter
        search={search}
        onChange={onChange}
        showsCreatorSource={!isForSlot && hasCreatorItems}
      />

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
        <ItemsOtherTypesFilter search={search} onChange={onChange} />
      )}
    </div>
  );
}
