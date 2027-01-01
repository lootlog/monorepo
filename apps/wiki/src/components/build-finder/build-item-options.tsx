import { Button } from "@lootlog/ui/components/button";
import { LevelRangeInputs } from "@lootlog/ui/components/level-range-inputs";
import { UpgradeSelect } from "@/components/common/upgrade-select";
import { t } from "@/i18n/messages";
import {
  type BuildItemFilters,
  poolMinLevel,
} from "@/lib/build-finder/build-pool";
import type { BuildSettings } from "@/lib/build-finder/build-settings";
import { RARITY_OPTIONS } from "@/lib/item-options";
import { BOSS_OPTIONS } from "@/lib/items-search";
import { BuildOptionToggles } from "./build-option-toggles";
import { BuildItemList } from "./build-item-list";
import { SettingGroup } from "@/components/common/setting-group";
import { SettingRow } from "@/components/common/setting-row";
import { BuildSlotRules } from "./build-slot-rules";
import { SwitchRow } from "@/components/common/switch-row";

type BuildItemOptionsProps = {
  settings: BuildSettings;
  onChange: (settings: BuildSettings) => void;
  level: number | null;
  disabled: boolean;
};

const LEVEL_STEPS = [0, 25, 50, 100] as const;

const ITEM_CHANGE_LIMITS = [null, 1, 2, 3, 4, 5] as const;

export function BuildItemOptions({
  settings,
  onChange,
  level,
  disabled,
}: BuildItemOptionsProps) {
  const { items, startFromScratch } = settings;
  const { all } = items;
  const defaultMinLevel = poolMinLevel(level);

  const changeAll = (change: Partial<BuildItemFilters>) =>
    onChange({ ...settings, items: { ...items, all: { ...all, ...change } } });

  const levelPresets = [
    { id: "standard", label: t("buildFinder.levels.standard"), minLevel: null },
    ...(level === null
      ? []
      : LEVEL_STEPS.map((step) => ({
          id: `from-${step}`,
          label:
            step === 0
              ? t("buildFinder.levels.only", { level })
              : t("buildFinder.levels.from", { level: level - step }),
          minLevel: Math.max(1, level - step),
        }))),
    { id: "any", label: t("buildFinder.levels.any"), minLevel: 1 },
  ];

  return (
    <SettingGroup title={t("buildFinder.sections.items")}>
      <SettingRow
        label={t("buildFinder.levels.title")}
        description={t("buildFinder.levels.hint", {
          level: defaultMinLevel ?? 1,
        })}
      >
        <div className="flex flex-col items-end gap-2">
          <LevelRangeInputs
            key={`${all.minLevel}-${all.maxLevel}`}
            labels={{
              group: t("buildFinder.levels.title"),
              min: t("buildFinder.levels.min"),
              max: t("buildFinder.levels.max"),
              minPlaceholder: String(defaultMinLevel ?? 1),
              maxPlaceholder: String(level ?? ""),
            }}
            minLevel={all.minLevel ?? undefined}
            maxLevel={all.maxLevel ?? undefined}
            onMinLevelChange={(minLevel) =>
              changeAll({ minLevel: minLevel ?? null })
            }
            onMaxLevelChange={(maxLevel) =>
              changeAll({ maxLevel: maxLevel ?? null })
            }
            className="w-56"
          />
          <div
            role="group"
            aria-label={t("buildFinder.levels.title")}
            className="flex flex-wrap justify-end gap-1"
          >
            {levelPresets.map((preset) => {
              const isChosen =
                preset.minLevel === all.minLevel && all.maxLevel === null;

              return (
                <Button
                  key={preset.id}
                  type="button"
                  size="xs"
                  variant={isChosen ? "secondary" : "ghost"}
                  aria-pressed={isChosen}
                  disabled={disabled}
                  onClick={() =>
                    changeAll({ minLevel: preset.minLevel, maxLevel: null })
                  }
                >
                  {preset.label}
                </Button>
              );
            })}
          </div>
        </div>
      </SettingRow>
      <SettingRow
        label={t("buildFinder.rarities")}
        description={t("buildFinder.raritiesHint")}
      >
        <BuildOptionToggles
          label={t("buildFinder.rarities")}
          options={RARITY_OPTIONS}
          optionLabel={(rarity) => t(`itemRarity.${rarity}`)}
          value={RARITY_OPTIONS.filter((rarity) =>
            all.rarities.includes(rarity),
          )}
          onChange={(rarities) => changeAll({ rarities })}
          disabled={disabled}
        />
      </SettingRow>
      <SwitchRow
        label={t("buildFinder.eventItems")}
        description={t("buildFinder.eventItemsHint")}
        checked={!all.withoutEvents}
        onChange={(allowed) => changeAll({ withoutEvents: !allowed })}
        disabled={disabled}
      />
      <SwitchRow
        label={t("buildFinder.retiredItems")}
        description={t("buildFinder.retiredItemsHint")}
        checked={!all.withoutRetired}
        onChange={(allowed) => changeAll({ withoutRetired: !allowed })}
        disabled={disabled}
      />
      <SettingRow label={t("buildFinder.excludedSources")}>
        <BuildOptionToggles
          label={t("buildFinder.excludedSources")}
          options={BOSS_OPTIONS}
          optionLabel={(type) => t(`npcTypes.${type}`)}
          value={BOSS_OPTIONS.filter((type) =>
            all.excludedSources.includes(type),
          )}
          onChange={(excludedSources) => changeAll({ excludedSources })}
          disabled={disabled}
        />
      </SettingRow>
      {!startFromScratch ? (
        <SettingRow
          label={t("buildFinder.itemLimit.title")}
          description={t("buildFinder.itemLimit.hint")}
        >
          <div
            role="group"
            aria-label={t("buildFinder.itemLimit.title")}
            className="flex flex-wrap justify-end gap-1"
          >
            {ITEM_CHANGE_LIMITS.map((limit) => {
              const isChosen = settings.maxItemChanges === limit;

              return (
                <Button
                  key={limit ?? "none"}
                  type="button"
                  size="xs"
                  variant={isChosen ? "secondary" : "ghost"}
                  aria-pressed={isChosen}
                  disabled={disabled}
                  className="tabular-nums"
                  onClick={() =>
                    onChange({ ...settings, maxItemChanges: limit })
                  }
                >
                  {limit ?? t("buildFinder.itemLimit.none")}
                </Button>
              );
            })}
          </div>
        </SettingRow>
      ) : null}
      <SwitchRow
        label={t("buildFinder.shortlist.title")}
        description={t("buildFinder.shortlist.hint")}
        checked={all.availableOnly ?? false}
        onChange={(availableOnly) => changeAll({ availableOnly })}
        disabled={disabled}
      />
      {all.availableOnly ? (
        <SettingRow
          isStacked
          label={t("buildFinder.shortlist.list")}
          description={t("buildFinder.shortlist.filters")}
        >
          <BuildItemList
            scope="available"
            items={all.availableItems ?? []}
            disabled={disabled}
            onChange={(availableItems) => changeAll({ availableItems })}
          />
        </SettingRow>
      ) : null}
      {all.excludedItems.length > 0 ? (
        <SettingRow
          label={t("buildFinder.excludedItems.title")}
          description={t("buildFinder.excludedItems.hint")}
        >
          <BuildItemList
            scope="excluded"
            items={all.excludedItems}
            disabled={disabled}
            onChange={(excludedItems) => changeAll({ excludedItems })}
          />
        </SettingRow>
      ) : null}
      <SettingRow label={t("buildFinder.upgrade")}>
        <UpgradeSelect
          compact
          label={t("buildFinder.upgrade")}
          value={settings.upgrade}
          onChange={(upgrade) => onChange({ ...settings, upgrade })}
          disabled={disabled}
        />
      </SettingRow>
      <BuildSlotRules
        settings={settings}
        onChange={onChange}
        defaultMinLevel={all.minLevel ?? defaultMinLevel}
        disabled={disabled}
      />
    </SettingGroup>
  );
}
