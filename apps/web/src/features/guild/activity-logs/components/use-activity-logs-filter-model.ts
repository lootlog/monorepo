import {
  type ListGuildActivityLogsSourceItem,
  type ListGuildActivityLogsTypeItem,
  getSuggestActorNamesQueryKey,
  getSuggestActorNamesQueryOptions,
  getSuggestClanNamesQueryKey,
  getSuggestClanNamesQueryOptions,
} from "@lootlog/client/activity";

import { useGuildId } from "@/hooks/context/use-guild-id";
import { useActivityLogsFilters } from "@/hooks/use-activity-logs-filters";
import { useMinuteTimestamp } from "@/hooks/utils/use-minute-timestamp";
import { useGetGuildById } from "@lootlog/client/main";
import { useQuery } from "@tanstack/react-query";
import { addDays, startOfDay } from "@/utils/date/calendar-days";
import {
  getActivityLogSources,
  getActivityLogTypes,
} from "../activity-logs.queries";

import { useTranslation } from "react-i18next";
import { buildActivityLogsFilterChips } from "./activity-logs-filter-chips";
import { useDebounce } from "@lootlog/ui/hooks/use-debounce";

const optionalText = (value: string) => (value.length > 0 ? value : undefined);

const getDateValue = (value: string | null | undefined) =>
  value ? new Date(value) : undefined;

export const useActivityLogsFilterModel = () => {
  const { t } = useTranslation();

  const { filters, setFilters, clearFilters, hasActiveFilters } =
    useActivityLogsFilters();

  const guildId = useGuildId();
  const debouncedNameSearch = useDebounce(filters.name ?? "", 300);
  const debouncedClanSearch = useDebounce(filters.clanName ?? "", 300);
  const trimmedNameSearch = debouncedNameSearch.trim();
  const trimmedClanSearch = debouncedClanSearch.trim();

  const { data: guild } = useGetGuildById({
    guildId: guildId ?? "",
  });

  const activityGuildId = guild?.id ?? "";
  const nameSearch = optionalText(trimmedNameSearch);
  const clanSearch = optionalText(trimmedClanSearch);

  const { data: nameSuggestionsResponse } = useQuery(
    getSuggestActorNamesQueryOptions(
      { guildId: activityGuildId },
      { search: nameSearch, limit: 8 },
      {
        query: {
          enabled: Boolean(activityGuildId && trimmedNameSearch.length >= 1),
          queryKey: getSuggestActorNamesQueryKey(
            { guildId: activityGuildId },
            { search: nameSearch, limit: 8 },
          ),
          staleTime: 5 * 60 * 1000,
        },
      },
    ),
  );

  const { data: clanNameSuggestionsResponse } = useQuery(
    getSuggestClanNamesQueryOptions(
      { guildId: activityGuildId },
      { search: clanSearch, limit: 8 },
      {
        query: {
          enabled: Boolean(activityGuildId && trimmedClanSearch.length >= 1),
          queryKey: getSuggestClanNamesQueryKey(
            { guildId: activityGuildId },
            { search: clanSearch, limit: 8 },
          ),
          staleTime: 5 * 60 * 1000,
        },
      },
    ),
  );

  const nameSuggestions = nameSuggestionsResponse?.suggestions ?? [];
  const clanNameSuggestions = clanNameSuggestionsResponse?.suggestions ?? [];

  const startDateValue = getDateValue(filters.startDate);
  const endDateValue = getDateValue(filters.endDate);
  const now = useMinuteTimestamp();
  const today = startOfDay(now);
  const minSelectableDate = addDays(today, -7);

  const normalizedStartDate = startDateValue
    ? startOfDay(startDateValue)
    : undefined;

  const isStartDateDisabled = (date: Date) => {
    const normalizedDate = startOfDay(date);

    return normalizedDate < minSelectableDate || normalizedDate > today;
  };

  const isEndDateDisabled = (date: Date) => {
    const normalizedDate = startOfDay(date);

    if (normalizedDate < minSelectableDate || normalizedDate > today) {
      return true;
    }

    if (normalizedStartDate && normalizedDate < normalizedStartDate) {
      return true;
    }

    return false;
  };

  const updateFilters = (newFilters: Partial<typeof filters>) => {
    const isTyping = "name" in newFilters || "clanName" in newFilters;

    const mergedFilters = {
      ...filters,
      ...newFilters,
    };

    const nextTypes = getActivityLogTypes(mergedFilters.types);
    const nextSources = getActivityLogSources(mergedFilters.sources);

    setFilters(
      {
        types: nextTypes.length > 0 ? nextTypes : null,
        sources: nextSources.length > 0 ? nextSources : null,
        startDate: mergedFilters.startDate || null,
        endDate: mergedFilters.endDate || null,
        name: mergedFilters.name || null,
        clanName: mergedFilters.clanName || null,
      },
      { history: isTyping ? "replace" : "push" },
    );
  };

  const activityTypes: {
    value: ListGuildActivityLogsTypeItem;
    label: string;
  }[] = [
    {
      value: "CONNECT_EVENT",
      label: t("activityLogs.filters.types.CONNECT_EVENT"),
    },
    {
      value: "DISCONNECT_EVENT",
      label: t("activityLogs.filters.types.DISCONNECT_EVENT"),
    },
  ];

  const activitySources: {
    value: ListGuildActivityLogsSourceItem;
    label: string;
  }[] = [
    { value: "GAME", label: t("activityLogs.filters.sources.GAME") },
    {
      value: "WEB_APP",
      label: t("activityLogs.filters.sources.WEB_APP"),
    },
  ];

  const selectedTypes = getActivityLogTypes(filters.types);
  const selectedSources = getActivityLogSources(filters.sources);

  const presets = [
    { label: t("activityLogs.filters.today"), start: today },
    {
      label: t("activityLogs.filters.yesterday"),
      start: addDays(today, -1),
      end: new Date(today.getTime() - 1),
    },
    { label: t("activityLogs.filters.week"), start: addDays(today, -6) },
  ];

  const activePreset = presets.find(
    ({ start, end }) =>
      startDateValue?.getTime() === start.getTime() &&
      endDateValue?.getTime() === end?.getTime(),
  );

  const activeFilterChips = buildActivityLogsFilterChips({
    filters,
    selectedTypes,
    selectedSources,
    updateFilters,
    translate: t,
    presetLabel: activePreset?.label,
  });

  return {
    filters,
    selectedTypes,
    selectedSources,
    activeFilterChips,
    nameSuggestions,
    updateFilters,
    clanNameSuggestions,
    activityTypes,
    activitySources,
    presets,
    activePreset,
    startDateValue,
    endDateValue,
    isStartDateDisabled,
    isEndDateDisabled,
    hasActiveFilters,
    clearFilters,
  };
};
