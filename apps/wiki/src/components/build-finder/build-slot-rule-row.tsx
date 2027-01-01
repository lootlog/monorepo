import { Checkbox } from "@lootlog/ui/components/checkbox";
import { Input } from "@lootlog/ui/components/input";
import { MAX_CHARACTER_LEVEL } from "@lootlog/domain/equipment-set";
import { t } from "@/i18n/messages";
import { BuildItemList } from "./build-item-list";
import {
  type BuildItemFilters,
  type BuildSlotId,
  LEVELLESS_SLOTS,
  type SlotItemOverrides,
} from "@/lib/build-finder/build-pool";

type BuildSlotRuleRowProps = {
  slotId: BuildSlotId;
  filters: BuildItemFilters;
  isChanged: boolean;
  defaultMinLevel: number | null;
  onChangedChange: (() => void) | undefined;
  onFiltersChange: (filters: SlotItemOverrides) => void;
  disabled: boolean;
};

const CELL = "flex items-center gap-2 @xl:justify-center";

export function BuildSlotRuleRow({
  slotId,
  filters,
  isChanged,
  defaultMinLevel,
  onChangedChange,
  onFiltersChange,
  disabled,
}: BuildSlotRuleRowProps) {
  const slot = t(`slots.${slotId}`);
  const areItemsOff = disabled || !isChanged;

  return (
    <li className="grid grid-cols-2 items-center gap-x-4 gap-y-2 border-b border-border/60 py-2 last:border-b-0 @xl:grid-cols-[minmax(7rem,1fr)_repeat(3,5.5rem)_6.5rem] @xl:gap-y-0">
      <span className="col-span-2 text-sm font-medium @xl:col-span-1">
        {slot}
      </span>
      <label className={CELL}>
        <Checkbox
          checked={isChanged}
          onCheckedChange={onChangedChange}
          disabled={disabled || !onChangedChange}
          aria-label={`${t("buildFinder.slotRules.change")}, ${slot}`}
        />
        <span className="text-xs text-muted-foreground @xl:sr-only">
          {t("buildFinder.slotRules.change")}
        </span>
      </label>
      <label className={CELL}>
        <Checkbox
          checked={!filters.withoutEvents}
          onCheckedChange={(checked) =>
            onFiltersChange({ withoutEvents: !checked })
          }
          disabled={areItemsOff}
          aria-label={`${t("buildFinder.slotRules.events")}, ${slot}`}
        />
        <span className="text-xs text-muted-foreground @xl:sr-only">
          {t("buildFinder.slotRules.events")}
        </span>
      </label>
      <label className={CELL}>
        <Checkbox
          checked={!filters.withoutRetired}
          onCheckedChange={(checked) =>
            onFiltersChange({ withoutRetired: !checked })
          }
          disabled={areItemsOff}
          aria-label={`${t("buildFinder.slotRules.retired")}, ${slot}`}
        />
        <span className="text-xs text-muted-foreground @xl:sr-only">
          {t("buildFinder.slotRules.retired")}
        </span>
      </label>
      {LEVELLESS_SLOTS.has(slotId) ? (
        <span />
      ) : (
        <Input
          type="number"
          inputMode="numeric"
          min={1}
          max={MAX_CHARACTER_LEVEL}
          className="h-8 tabular-nums"
          aria-label={t("buildFinder.slotRules.minLevelOf", { slot })}
          placeholder={defaultMinLevel === null ? "" : String(defaultMinLevel)}
          value={filters.minLevel ?? ""}
          disabled={areItemsOff}
          onChange={(event) => {
            const level = Number.parseInt(event.target.value, 10);

            onFiltersChange({
              minLevel: Number.isInteger(level) && level > 0 ? level : null,
            });
          }}
        />
      )}
      <div className="col-span-full @xl:mt-1">
        <BuildItemList
          scope={slotId}
          items={filters.allowedItems ?? []}
          disabled={areItemsOff}
          onChange={(allowedItems) => onFiltersChange({ allowedItems })}
        />
      </div>
    </li>
  );
}
