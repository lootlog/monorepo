import { FilterSection } from "@/components/common/filter-section";
import { LevelFilterSection } from "@/components/common/level-filter-section";
import { evenLevelPresets } from "@/lib/level-brackets";
import { FilterTile } from "@/components/filter-tile";
import { TriStateFilter } from "@/components/common/tri-state-filter";
import { useId } from "react";
import { t } from "@/i18n/messages";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@lootlog/ui/components/select";
import { formatCatalogMonth, latestCatalogMonths } from "@/lib/catalog-days";
import {
  hasEventMonsters,
  isNpcFilterType,
  NPC_TYPE_OPTIONS,
  npcKindColorStyle,
  npcKindLabel,
} from "@/lib/npc-types";
import type { NpcsSearch } from "@/lib/npcs-search";

const FIRST_SEEN_MONTHS = 24;

type NpcsFilterPanelProps = {
  search: NpcsSearch;
  onChange: (change: Partial<NpcsSearch>) => void;
};

export function NpcsFilterPanel({ search, onChange }: NpcsFilterPanelProps) {
  const type = isNpcFilterType(search.types) ? search.types : undefined;
  const hasEvents = hasEventMonsters(type);

  const firstSeenLabelId = useId();
  const months = latestCatalogMonths(FIRST_SEEN_MONTHS);

  const monthItems = [
    { value: "", label: t("npcs.anyMonth") },
    ...(search.firstSeen && !months.includes(search.firstSeen)
      ? [search.firstSeen]
      : []
    )
      .concat(months)
      .map((month) => ({ value: month, label: formatCatalogMonth(month) })),
  ];

  return (
    <div className="flex flex-col">
      <FilterSection
        title={t("npcs.types")}
        count={type ? 1 : 0}
        onClear={() => onChange({ types: "" })}
        defaultOpen
      >
        <div className="flex flex-wrap gap-1.5">
          {NPC_TYPE_OPTIONS.map((option) => (
            <FilterTile
              key={option}
              label={npcKindLabel(option)}
              icon={
                <span
                  aria-hidden="true"
                  style={npcKindColorStyle(option)}
                  className="size-2 rounded-full bg-(--npc-type,color-mix(in_oklab,var(--muted-foreground)_45%,transparent))"
                />
              }
              pressed={type === option}
              onPressedChange={(pressed) =>
                onChange({ types: pressed ? option : "" })
              }
            />
          ))}
        </div>
      </FilterSection>

      <LevelFilterSection
        presets={evenLevelPresets(({ min, max }) =>
          max === undefined
            ? t("filters.levelFrom", { min })
            : t("filters.levelBracket", { min, max }),
        )}
        minLevel={search.minLevel}
        maxLevel={search.maxLevel}
        onChange={onChange}
      />

      <FilterSection
        title={t("filters.availability")}
        count={
          (hasEvents && search.events ? 1 : 0) + (search.firstSeen ? 1 : 0)
        }
        onClear={() => onChange({ events: "", firstSeen: "" })}
        defaultOpen
      >
        <div className="flex flex-col gap-3">
          <TriStateFilter
            label={t("filters.eventsRow")}
            value={hasEvents ? search.events : ""}
            hidden="exclude"
            only="only"
            onChange={(events) => onChange({ events })}
            note={hasEvents ? undefined : t("npcs.noEventMonsters")}
          />
          <div className="flex flex-col gap-1.5">
            <span
              id={firstSeenLabelId}
              className="text-xs text-muted-foreground"
            >
              {t("npcs.firstSeen")}
            </span>
            <Select
              value={search.firstSeen}
              onValueChange={(value) => onChange({ firstSeen: value ?? "" })}
              items={monthItems}
            >
              <SelectTrigger
                size="sm"
                className="w-full"
                aria-labelledby={firstSeenLabelId}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {monthItems.map(({ value, label }) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </FilterSection>
    </div>
  );
}
