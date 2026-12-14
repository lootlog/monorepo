import { LevelRangeInputs } from "@lootlog/ui/components/level-range-inputs";
import { FilterTile } from "@/components/filter-tile";
import { t } from "@/i18n/messages";
import type { LevelPreset } from "@/lib/level-brackets";
import { FilterSection } from "./filter-section";

type LevelRange = {
  minLevel: number | undefined;
  maxLevel: number | undefined;
};

type LevelFilterSectionProps = LevelRange & {
  presets: readonly LevelPreset[];
  presetsLabel?: string;
  onChange: (change: Partial<LevelRange>) => void;
};

export function LevelFilterSection({
  minLevel,
  maxLevel,
  presets,
  presetsLabel,
  onChange,
}: LevelFilterSectionProps) {
  const setLevel = (min: number | undefined, max: number | undefined) =>
    onChange({ minLevel: min, maxLevel: max });

  return (
    <FilterSection
      title={t("filters.level")}
      count={minLevel !== undefined || maxLevel !== undefined ? 1 : 0}
      onClear={() => setLevel(undefined, undefined)}
      defaultOpen
    >
      <div className="flex flex-col gap-2">
        {presetsLabel ? (
          <span className="text-xs text-muted-foreground">{presetsLabel}</span>
        ) : null}
        <div
          className={
            presets.length > 6
              ? "grid grid-cols-4 gap-1.5"
              : "grid grid-cols-3 gap-1.5"
          }
        >
          {presets.map(({ label, hint, min, max }) => {
            const isPressed = minLevel === min && maxLevel === max;

            return (
              <FilterTile
                key={label}
                label={label}
                hint={hint}
                pressed={isPressed}
                onPressedChange={(pressed) =>
                  pressed ? setLevel(min, max) : setLevel(undefined, undefined)
                }
                centered
              />
            );
          })}
        </div>
        <LevelRangeInputs
          size="default"
          labels={{
            group: t("filters.level"),
            min: t("filters.minLevel"),
            max: t("filters.maxLevel"),
            minPlaceholder: t("filters.minLevelPlaceholder"),
            maxPlaceholder: t("filters.maxLevelPlaceholder"),
          }}
          minLevel={minLevel}
          maxLevel={maxLevel}
          onMinLevelChange={(level) => onChange({ minLevel: level })}
          onMaxLevelChange={(level) => onChange({ maxLevel: level })}
        />
      </div>
    </FilterSection>
  );
}
