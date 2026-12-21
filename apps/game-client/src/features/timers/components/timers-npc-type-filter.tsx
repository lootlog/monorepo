import { ChevronDown } from "lucide-react";
import { useState, type FC } from "react";
import { useTranslation } from "@/i18n/translation";
import { cn } from "cn";
import type { NpcType } from "@/api/npcs.api";
import { TIMER_NPC_TYPES } from "../constants/timer-npc-types";
import { ChecklistMenu } from "@/components/checklist-menu";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { toolbarStripLightDividerClassName } from "@/components/ui/toolbar-strip";
import { getNpcTypeNames } from "@/constants/margonem";
import { useNpcTypeColors } from "@/lib/settings-persistence/use-appearance-settings";

const MAX_TRIGGER_BADGES = 3;

type TimersNpcTypeFilterProps = {
  selectedNpcTypes: NpcType[];
  onChange: (selectedNpcTypes: NpcType[]) => void;
};

export const TimersNpcTypeFilter: FC<TimersNpcTypeFilterProps> = ({
  selectedNpcTypes,
  onChange,
}) => {
  const { t } = useTranslation("timers");
  const [open, setOpen] = useState(false);
  const selected = new Set(selectedNpcTypes);
  const { npcTypeColors } = useNpcTypeColors();
  const selectedTypes = TIMER_NPC_TYPES.filter((type) => selected.has(type));
  const allSelected = selectedTypes.length === TIMER_NPC_TYPES.length;

  const badgeTypes =
    selectedTypes.length > MAX_TRIGGER_BADGES
      ? selectedTypes.slice(0, MAX_TRIGGER_BADGES - 1)
      : selectedTypes;

  const hiddenBadgeCount = selectedTypes.length - badgeTypes.length;

  const toggle = (type: NpcType) => {
    onChange(
      selected.has(type)
        ? selectedNpcTypes.filter((entry) => entry !== type)
        : [...selectedNpcTypes, type],
    );
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={t("filters.npcTypesLabel")}
          aria-expanded={open}
          className={cn(
            toolbarStripLightDividerClassName,
            "ll-custom-cursor-pointer ll:flex ll:h-full ll:shrink-0 ll:items-center ll:gap-1 ll:bg-transparent ll:px-2 ll:pt-px ll:text-[11px] ll:mobile:px-3 ll:mobile:text-[13px] ll:text-foreground/90 ll:transition-colors ll:hover:bg-white/5 ll:focus-visible:outline-2 ll:focus-visible:-outline-offset-2 ll:focus-visible:outline-ring",
            open && "ll:bg-white/5",
          )}
        >
          {allSelected || selectedTypes.length === 0 ? (
            <span
              className={cn(selectedTypes.length === 0 && "ll:text-selected")}
            >
              {t(allSelected ? "filters.npcTypes" : "filters.npcTypesNone")}
            </span>
          ) : (
            <span
              aria-hidden="true"
              className="ll:flex ll:items-center ll:gap-0.5"
            >
              {badgeTypes.map((type) => (
                <span
                  key={type}
                  className="ll:rounded-xs ll:bg-(--npc-type)/20 ll:px-1 ll:text-[11px] ll:leading-3.5 ll:font-semibold ll:text-[color-mix(in_oklab,var(--npc-type)_60%,var(--foreground))] ll:mobile:text-xs ll:mobile:leading-4"
                  style={{ "--npc-type": npcTypeColors[type] }}
                >
                  {getNpcTypeNames(type)?.shortname}
                </span>
              ))}
              {hiddenBadgeCount > 0 ? (
                <span className="ll:px-0.5 ll:font-semibold ll:text-muted-foreground ll:tabular-nums">
                  +{hiddenBadgeCount}
                </span>
              ) : null}
            </span>
          )}
          <ChevronDown aria-hidden="true" className="ll:size-3 ll:opacity-70" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="ll-action-menu ll:w-48 ll:overflow-hidden ll:p-0 ll:mobile:w-60"
      >
        <div className="ll:flex ll:items-center ll:justify-between ll:gap-2 ll:border-0 ll:border-b ll:border-solid ll:border-separator ll:py-0.5 ll:pr-1 ll:pl-1.5">
          <span className="ll:text-[11px] ll:text-muted-foreground ll:mobile:text-xs">
            {t("filters.npcTypesHint")}
          </span>
          <Button
            size="xs"
            variant="quiet"
            disabled={allSelected}
            className="ll:px-1.5 ll:text-[11px] ll:mobile:text-xs"
            onClick={() => onChange([...TIMER_NPC_TYPES])}
          >
            {t("filters.npcTypesAll")}
          </Button>
        </div>
        <ChecklistMenu
          aria-label={t("filters.npcTypesLabel")}
          items={TIMER_NPC_TYPES.map((type) => ({
            value: type,
            label: t(`npcType:${type}`),
          }))}
          selected={selected}
          onToggle={toggle}
          onSelectOnly={(type) => onChange([type])}
        />
      </PopoverContent>
    </Popover>
  );
};
