import type { FilterChip } from "@/components/common/filter-chip-list";
import type {
  ListGuildActivityLogsSourceItem as ActivitySource,
  ListGuildActivityLogsTypeItem as ActivityType,
} from "@lootlog/client/activity";
import type { TFunction } from "i18next";
import { timestampToDate } from "@/utils/date/parse-timestamp-to-date";

type ActivityLogsChipFilters = {
  name: string;
  clanName: string;
  startDate: string;
  endDate: string;
};

type BuildActivityLogsFilterChipsOptions = {
  filters: ActivityLogsChipFilters;
  selectedTypes: ActivityType[];
  selectedSources: ActivitySource[];
  updateFilters: (
    filters: Partial<
      ActivityLogsChipFilters & { types: string[]; sources: string[] }
    >,
  ) => void;
  translate: TFunction;
  presetLabel?: string;
};

export const buildActivityLogsFilterChips = ({
  filters,
  selectedTypes,
  selectedSources,
  updateFilters,
  translate: t,
  presetLabel,
}: BuildActivityLogsFilterChipsOptions): FilterChip[] => {
  const textChips = [
    { id: "name", key: "player", value: filters.name },
    { id: "clanName", key: "clan", value: filters.clanName },
  ] as const;

  const dateChips = [
    { id: "startDate", key: "from", value: filters.startDate },
    { id: "endDate", key: "to", value: filters.endDate },
  ] as const;

  return [
    ...textChips.flatMap((chip) =>
      chip.value
        ? [
            {
              id: chip.id,
              label: t(`activityLogs.filters.chips.${chip.key}`, {
                value: chip.value,
              }),
              onRemove: () => updateFilters({ [chip.id]: "" }),
            },
          ]
        : [],
    ),
    ...selectedTypes.map((type) => ({
      id: `type:${type}`,
      label: t(`activityLogs.filters.types.${type}`),
      onRemove: () =>
        updateFilters({
          types: selectedTypes.filter((selected) => selected !== type),
        }),
    })),
    ...selectedSources.map((source) => ({
      id: `source:${source}`,
      label: t(`activityLogs.filters.sources.${source}`),
      onRemove: () =>
        updateFilters({
          sources: selectedSources.filter((selected) => selected !== source),
        }),
    })),
    ...(presetLabel
      ? [
          {
            id: "dateRange",
            label: presetLabel,
            onRemove: () => updateFilters({ startDate: "", endDate: "" }),
          },
        ]
      : dateChips.flatMap((chip) =>
          chip.value
            ? [
                {
                  id: chip.id,
                  label: t(`activityLogs.filters.chips.${chip.key}`, {
                    value: timestampToDate(chip.value),
                  }),
                  onRemove: () => updateFilters({ [chip.id]: "" }),
                },
              ]
            : [],
        )),
  ];
};
