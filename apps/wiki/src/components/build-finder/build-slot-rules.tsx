import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@lootlog/ui/components/accordion";
import { Button } from "@lootlog/ui/components/button";
import { t } from "@/i18n/messages";
import {
  BUILD_SLOTS,
  slotItemFilters,
  withSlotFilters,
} from "@/lib/build-finder/build-pool";
import {
  type BuildSettings,
  withSlotLockToggled,
  withSlotsLocked,
} from "@/lib/build-finder/build-settings";
import { BuildSlotRuleRow } from "./build-slot-rule-row";

type BuildSlotRulesProps = {
  settings: BuildSettings;
  onChange: (settings: BuildSettings) => void;
  defaultMinLevel: number | null;
  disabled: boolean;
};

const SLOT_HEADER = "text-center text-xs font-medium text-muted-foreground";

export function BuildSlotRules({
  settings,
  onChange,
  defaultMinLevel,
  disabled,
}: BuildSlotRulesProps) {
  const { items, startFromScratch } = settings;

  return (
    <Accordion>
      <AccordionItem value="slots" className="py-3">
        <AccordionTrigger>{t("buildFinder.slotRules.title")}</AccordionTrigger>
        <AccordionContent className="flex flex-col gap-2">
          <p className="max-w-prose text-xs text-pretty text-muted-foreground">
            {t(
              startFromScratch
                ? "buildFinder.presets.slotHint"
                : "buildFinder.slotRules.hint",
            )}
          </p>
          <p className="max-w-prose text-xs text-pretty text-muted-foreground">
            {t("buildFinder.shortlist.slotHint")}
          </p>
          {!startFromScratch ? (
            <div className="flex flex-wrap gap-1">
              <Button
                type="button"
                size="xs"
                variant="outline"
                disabled={
                  disabled || settings.lockedSlots.length === BUILD_SLOTS.length
                }
                onClick={() => onChange(withSlotsLocked(settings, BUILD_SLOTS))}
              >
                {t("buildFinder.slotLock.lockAll")}
              </Button>
              <Button
                type="button"
                size="xs"
                variant="outline"
                disabled={disabled || settings.lockedSlots.length === 0}
                onClick={() => onChange(withSlotsLocked(settings, []))}
              >
                {t("buildFinder.slotLock.unlockAll")}
              </Button>
            </div>
          ) : null}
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
                isChanged={
                  startFromScratch || !settings.lockedSlots.includes(slotId)
                }
                defaultMinLevel={defaultMinLevel}
                disabled={disabled}
                onChangedChange={
                  startFromScratch
                    ? undefined
                    : () => onChange(withSlotLockToggled(settings, slotId))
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
  );
}
