import { FilterSection } from "@/components/common/filter-section";
import { LevelFilterSection } from "@/components/common/level-filter-section";
import { levelWindowPresets } from "@/lib/level-brackets";
import { FilterTile } from "@/components/filter-tile";
import { TriStateFilter } from "@/components/common/tri-state-filter";
import { useId } from "react";
import { NPC_TYPE_PILL_CLASS } from "@lootlog/ui/lib/npc-type-colors";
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
  NPC_TYPE_OPTIONS,
  npcKindColorStyle,
  npcKindLabel,
} from "@/lib/npc-types";
import {
  npcEvents,
  npcEventsParam,
  npcFilterTypes,
  type NpcsSearch,
  npcTypesParam,
} from "@/lib/npcs-search";

const FIRST_SEEN_MONTHS = 24;

type NpcsFilterPanelProps = {
  search: NpcsSearch;
  onChange: (change: Partial<NpcsSearch>) => void;
};

export function NpcsFilterPanel({ search, onChange }: NpcsFilterPanelProps) {
  const types = npcFilterTypes(search);
  const events = npcEvents(search);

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
        count={search.types ? 1 : 0}
        onClear={() => onChange({ types: "" })}
        defaultOpen
      >
        <div className="flex flex-wrap gap-1.5">
          {NPC_TYPE_OPTIONS.map((option) => {
            const color = npcKindColorStyle(option);

            return (
              <FilterTile
                key={option}
                label={npcKindLabel(option)}
                style={color}
                className={color ? NPC_TYPE_PILL_CLASS : undefined}
                pressed={types.includes(option)}
                onPressedChange={(pressed) =>
                  onChange({
                    types: npcTypesParam(
                      search,
                      pressed
                        ? [...types, option]
                        : types.filter((type) => type !== option),
                    ),
                  })
                }
              />
            );
          })}
        </div>
      </FilterSection>

      <LevelFilterSection
        presets={levelWindowPresets(({ level, min }) =>
          t("npcs.levelWindow", { level, min }),
        )}
        presetsLabel={t("filters.levelWindows")}
        minLevel={search.minLevel}
        maxLevel={search.maxLevel}
        onChange={onChange}
      />

      <FilterSection
        title={t("filters.availability")}
        count={
          (events !== undefined && search.events ? 1 : 0) +
          (search.firstSeen ? 1 : 0)
        }
        onClear={() => onChange({ events: "", firstSeen: "" })}
        defaultOpen
      >
        <div className="flex flex-col gap-3">
          <TriStateFilter
            label={t("filters.eventsRow")}
            value={events === "include" ? "" : (events ?? "")}
            hidden="exclude"
            only="only"
            onChange={(choice) =>
              onChange({ events: npcEventsParam(search, choice || "include") })
            }
            note={events === undefined ? t("npcs.noEventMonsters") : undefined}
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
