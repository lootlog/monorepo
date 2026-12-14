import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@lootlog/ui/components/accordion";
import { Button } from "@lootlog/ui/components/button";
import { LevelRangeInputs } from "@lootlog/ui/components/level-range-inputs";
import { UpgradeSelect } from "@/components/common/upgrade-select";
import { t } from "@/i18n/messages";
import {
  BUILD_SLOTS,
  type BuildItemFilters,
  poolMinLevel,
  slotItemFilters,
  withSlotFilters,
} from "@/lib/build-finder/build-pool";
import type { BuildSettings } from "@/lib/build-finder/build-run";
import { RARITY_OPTIONS } from "@/lib/item-options";
import { BOSS_OPTIONS } from "@/lib/items-search";
import { BuildOptionToggles } from "./build-option-toggles";
import { SettingGroup } from "@/components/common/setting-group";
import { SettingRow } from "@/components/common/setting-row";
import { BuildSlotRuleRow } from "./build-slot-rule-row";
import { SwitchRow } from "@/components/common/switch-row";

type BuildItemOptionsProps = {
  settings: BuildSettings;
  onChange: (settings: BuildSettings) => void;
  level: number | null;
  disabled: boolean;
};

const LEVEL_STEPS = [0, 25, 50, 100] as const;

const SLOT_HEADER = "text-center text-xs font-medium text-muted-foreground";

export function BuildItemOptions({
  settings,
  onChange,
  level,
  disabled,
}: BuildItemOptionsProps) {
  const { items } = settings;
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
      <SettingRow
        label={t("buildFinder.excludedSources")}
        description={t("buildFinder.excludedSourcesHint")}
      >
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
      <SettingRow
        label={t("buildFinder.upgrade")}
        description={t("buildFinder.upgradeHint")}
      >
        <UpgradeSelect
          compact
          label={t("buildFinder.upgrade")}
          value={settings.upgrade}
          onChange={(upgrade) => onChange({ ...settings, upgrade })}
          disabled={disabled}
        />
      </SettingRow>
      <Accordion>
        <AccordionItem value="slots" className="py-3">
          <AccordionTrigger>
            {t("buildFinder.slotRules.title")}
          </AccordionTrigger>
          <AccordionContent className="flex flex-col gap-2">
            <p className="max-w-prose text-xs text-pretty text-muted-foreground">
              {t("buildFinder.slotRules.hint")}
            </p>
            <div
              aria-hidden="true"
              className="hidden grid-cols-[minmax(7rem,1fr)_repeat(3,5.5rem)_6.5rem] gap-x-4 border-b border-border/60 pb-1 @xl:grid"
            >
              <span className="text-xs font-medium text-muted-foreground">
                {t("buildFinder.slotRules.slot")}
              </span>
              <span className={SLOT_HEADER}>
                {t("buildFinder.slotRules.change")}
              </span>
              <span className={SLOT_HEADER}>
                {t("buildFinder.slotRules.events")}
              </span>
              <span className={SLOT_HEADER}>
                {t("buildFinder.slotRules.retired")}
              </span>
              <span className={SLOT_HEADER}>
                {t("buildFinder.slotRules.minLevel")}
              </span>
            </div>
            <ul className="flex flex-col">
              {BUILD_SLOTS.map((slotId) => (
                <BuildSlotRuleRow
                  key={slotId}
                  slotId={slotId}
                  filters={slotItemFilters(items, slotId)}
                  isChanged={!settings.lockedSlots.includes(slotId)}
                  defaultMinLevel={all.minLevel ?? defaultMinLevel}
                  disabled={disabled}
                  onChangedChange={(isChanged) =>
                    onChange({
                      ...settings,
                      lockedSlots: isChanged
                        ? settings.lockedSlots.filter(
                            (locked) => locked !== slotId,
                          )
                        : [...settings.lockedSlots, slotId],
                    })
                  }
                  onFiltersChange={(change) =>
                    onChange({
                      ...settings,
                      items: withSlotFilters(items, slotId, change),
                    })
                  }
                />
              ))}
            </ul>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </SettingGroup>
  );
}
